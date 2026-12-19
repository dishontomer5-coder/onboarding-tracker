import { AutomationError, APP_URL, SYSTEM_ACTOR, emailOwners, notify, runRule, safe } from "@/lib/automationCore.server";
import { escapeHtml, logChange, ownerFields } from "@/lib/actionCore.server";
import { hubspotWriter } from "@/lib/hubspot.server";
import { createCompanyNote } from "@/lib/hubspotActions.server";
import { createSubitem } from "@/lib/mondayActions.server";
import { listAll } from "@/lib/syncUtils.server";
import { ACCOUNT_FIELDS, TASK_STATUSES } from "@/lib/ruleOptions";
import { reasons, forLead } from '@/lib/attentionFlags';

const ownerReasons = a => reasons(a.attention_reason).filter(f => !forLead(f)).join('; ');

// Rules made in the rule builder: "when X happens (if Y), do Z".
// Each rule remembers the last value it saw per record (RuleWatch), so it fires once per real change,
// whichever system made it: the app, a Monday.com webhook or a HubSpot/Monday.com sync.

const DAY = 86400000;
const today = () => new Date().toISOString().slice(0, 10);
const plusDays = (days) => new Date(Date.now() + days * DAY).toISOString().slice(0, 10);

export { ACCOUNT_FIELDS, TASK_STATUSES };
export const ROLE_FIELDS = { csm: "csm_email", ae: "ae_email", se: "se_email" };
const ROLE_LABEL = { csm: "CSM", ae: "AE", se: "SE" };

// What each trigger watches, per record. A change in this value (to `to`, if set) fires the rule.
const TRIGGERS = {
  account_field: {
    on: "account",
    value: (a, c) => a[c.field] ?? "",
    fires: (prev, next, c) => prev !== next && (!c.to || next === c.to),
  },
  account_flagged: { on: "account", value: (a) => (a.attention_flag && ownerReasons(a) ? "1" : "0"), fires: (prev, next) => prev === "0" && next === "1" },
  account_created: { on: "account", value: () => "1", fires: (prev) => prev === undefined },
  task_status: {
    on: "task",
    value: (t) => t.status ?? "",
    fires: (prev, next, c) => prev !== next && (!c.to || next === c.to),
  },
  task_overdue: {
    on: "task",
    value: (t) => (!t.is_archived && t.status !== "Done" && t.due_date && t.due_date < today() ? "1" : "0"),
    fires: (prev, next) => prev === "0" && next === "1",
  },
};
export const TRIGGER_KEYS = Object.keys(TRIGGERS);

function conditionsHold(account, cond = {}) {
  if (cond.territory && account?.territory !== cond.territory) return false;
  if (cond.customer_status && account?.customer_status !== cond.customer_status) return false;
  if (cond.min_amount && !(Number(account?.deal_amount) >= Number(cond.min_amount))) return false;
  if (cond.renewal_within_days) {
    if (!account?.deal_close_date) return false;
    const days = Math.round((Date.parse(account.deal_close_date) - Date.parse(today())) / DAY);
    if (days < 0 || days > Number(cond.renewal_within_days)) return false;
  }
  return true;
}

const emailsFor = (account, roles = []) =>
  [...new Set(roles.map((r) => account?.[ROLE_FIELDS[r]]?.trim().toLowerCase()).filter(Boolean))];

// The roles' emails; if the account has nobody in them, the fallback role's (when the rule sets one).
// `note` says so, for the run log.
function recipients(account, roles = [], fallback) {
  const emails = emailsFor(account, roles);
  if (emails.length || !fallback) return { emails, note: "" };
  const backup = emailsFor(account, [fallback]);
  return { emails: backup, note: backup.length ? `no ${roles.map((r) => ROLE_LABEL[r]).join("/")} on the account, so the ${ROLE_LABEL[fallback]} instead` : "" };
}

// Fill {account}, {value}, {task} in the text the rule author wrote.
// {account} is the account's name; ctx.account itself is the whole record.
const fill = (text, ctx) => String(text ?? "").replace(/\{(account|value|task)\}/g, (_, k) => (k === "account" ? ctx.account?.account_name : ctx[k]) ?? "");

async function runActions(base44, db, rule, ctx) {
  const { account } = ctx;
  const done = [];
  for (const act of rule.config.actions ?? []) {
    if (act.type === "notify" || act.type === "email") {
      const { emails, note } = recipients(account, act.roles, act.fallback_role);
      if (!emails.length) { done.push(`${act.type === "notify" ? "Notify" : "Email"}: nobody in that role`); continue; }
      const title = fill(act.title || rule.name, ctx);
      const body = fill(act.message || ctx.summary, ctx);
      const also = note ? ` (${note})` : "";
      if (act.type === "notify") {
        await notify(db, emails, { account, title, body });
        done.push(`notified ${emails.length} in the app${also}`);
      } else {
        const sent = await emailOwners(base44, emails, "RuleAlert", { title: safe(title), message: safe(body), account_name: safe(account?.account_name), link: `${APP_URL}/accounts/${account?.id ?? ""}` });
        done.push(`email accepted for ${sent} of ${emails.length}${also}`);
      }
    } else if (act.type === "monday_task") {
      if (!account?.has_rollout || !account.monday_item_id) throw new AutomationError(`${done.length ? done.join("; ") + "; " : ""}no Monday.com task: the account has no rollout`);
      const title = fill(act.title, ctx).slice(0, 200) || rule.name;
      // "One open at a time": an open task with this title on the rollout means no new one.
      if (act.one_open) {
        const same = (await db.OnboardingTask.filter({ account_monday_item_id: account.monday_item_id, title }, { limit: 20 })).items;
        if (same.some((x) => !x.is_archived && x.status !== "Done")) { done.push(`Monday.com task "${title}" is already open, so no new one`); continue; }
      }
      const { emails: [assignee], note } = recipients(account, [act.role], act.fallback_role);
      const owner = assignee ?? account.csm_email?.toLowerCase() ?? null;
      const sub = await createSubitem(account.monday_item_id, title, plusDays(Number(act.due_days) || 7), owner);
      const task = await db.OnboardingTask.create({ ...sub, account_monday_item_id: account.monday_item_id, is_archived: false, ...ownerFields(account) });
      await logChange(db, SYSTEM_ACTOR, { account, record: task, record_type: "OnboardingTask", field: "Task added", old_value: "", new_value: `${task.title} (due ${task.due_date}) by rule "${rule.name}"`, target: "monday" });
      done.push(`Monday.com task "${title}" for the ${ROLE_LABEL[act.role] ?? "CSM"}${note ? ` (${note})` : ""}`);
    } else if (act.type === "hubspot_note") {
      if (!account?.hubspot_record_id || account.in_hubspot === false) throw new AutomationError(`${done.length ? done.join("; ") + "; " : ""}no HubSpot note: the account is not in HubSpot`);
      const text = fill(act.message || ctx.summary, ctx);
      const noteId = await createCompanyNote(await hubspotWriter(base44), account.hubspot_record_id, `${escapeHtml(text)}<br><br>— Rule "${escapeHtml(rule.name)}" in Ridgeline CRM`);
      await db.Activity.create({ account_id: account.id, kind: "note", source: "app", hubspot_id: noteId, body: text, author_email: "automation", target: "hubspot", created_at: new Date().toISOString(), ...ownerFields(account) });
      done.push("HubSpot note logged");
    }
  }
  return done.join("; ") || "Nothing to do";
}

// Runs after every account or task change. `seedOnly` records current values without firing (Demo reset).
export async function evaluateCustomRules(db, base44, { seedOnly = false } = {}) {
  const rules = (await db.AutomationRule.filter({ custom: true }, { limit: 100 })).items.filter((r) => r.config?.trigger && TRIGGERS[r.config.trigger.type]);
  if (!rules.length) return;
  const needs = new Set(rules.map((r) => TRIGGERS[r.config.trigger.type].on));
  const accounts = await listAll(db.Account);
  const tasks = needs.has("task") ? await listAll(db.OnboardingTask) : [];
  const accountByItem = new Map(accounts.filter((a) => a.monday_item_id).map((a) => [a.monday_item_id, a]));
  const watches = await listAll(db.RuleWatch);
  const seen = new Map(watches.map((w) => [`${w.rule_key}|${w.record_id}`, w]));

  for (const rule of rules) {
    const c = rule.config.trigger;
    const t = TRIGGERS[c.type];
    const records = t.on === "account" ? accounts : tasks.filter((x) => !x.is_archived);
    // A rule's first pass only records what is there now; it never fires for the past.
    const firstPass = seedOnly || !rule.seeded;
    const creates = [];
    for (const rec of records) {
      const next = t.value(rec, c);
      const w = seen.get(`${rule.key}|${rec.id}`);
      const prev = w?.value;
      // Two evaluations of the same change (e.g. a webhook and a sync at once) share this version, so it runs once.
      if (w && prev === next) continue;
      if (w) await db.RuleWatch.update(w.id, { value: next });
      else creates.push({ rule_key: rule.key, record_id: rec.id, value: next });
      if (firstPass || !rule.enabled) continue;
      // A record new to the rule (not seen before) only fires "account created".
      if (!w && c.type !== "account_created") continue;
      if (!t.fires(prev, next, c)) continue;
      const account = t.on === "account" ? rec : accountByItem.get(rec.account_monday_item_id);
      if (!account || !conditionsHold(account, rule.config.conditions)) continue;
      const summary =
        c.type === "account_field" ? `${account.account_name}: ${ACCOUNT_FIELDS[c.field]?.label ?? c.field} ${prev || "(empty)"} → ${next || "(empty)"}`
        : c.type === "account_flagged" ? `${account.account_name} needs attention: ${ownerReasons(account)}`
        : c.type === "account_created" ? `New account: ${account.account_name}`
        : c.type === "task_status" ? `${account.account_name}: task "${rec.title}" is now ${next}`
        : `${account.account_name}: task "${rec.title}" is overdue (due ${rec.due_date})`;
      const ctx = { account, summary, value: next, task: t.on === "task" ? rec.title : "" };
      await runRule(db, { key: rule.key, account, dedup_key: `${rule.key}:${rec.id}:${prev ?? ""}->${next}:${w?.updated_date ?? w?.created_date ?? "new"}` }, () => runActions(base44, db, rule, ctx));
    }
    for (let i = 0; i < creates.length; i += 50) await db.RuleWatch.bulkCreate(creates.slice(i, i + 50));
    if (!rule.seeded && !seedOnly) await db.AutomationRule.update(rule.id, { seeded: true });
  }
}

// Plain-language When / If / Then lines shown on the Automations page.
export function describeRule(config) {
  const c = config.trigger;
  const trigger =
    c.type === "account_field" ? `An account's ${ACCOUNT_FIELDS[c.field]?.label.toLowerCase()} changes${c.to ? ` to ${c.to}` : ""}`
    : c.type === "account_flagged" ? "An account is flagged as needing attention"
    : c.type === "account_created" ? "A new account is created"
    : c.type === "task_status" ? `A task's status changes${c.to ? ` to ${c.to}` : ""}`
    : "A task becomes overdue";
  const k = config.conditions ?? {};
  const conds = [
    k.territory && `territory is ${k.territory}`,
    k.customer_status && `status is ${k.customer_status}`,
    k.min_amount && `deal is at least $${Number(k.min_amount).toLocaleString("en-US")}`,
    k.renewal_within_days && `renewal is within ${k.renewal_within_days} days`,
  ].filter(Boolean);
  const roles = (r) => (r ?? []).map((x) => ROLE_LABEL[x]).join(", ") || "nobody";
  const fb = (a) => (a.fallback_role ? ` (the ${ROLE_LABEL[a.fallback_role]} if there is none)` : "");
  const actions = (config.actions ?? []).map((a) =>
    a.type === "notify" ? `notify the ${roles(a.roles)}${fb(a)} in the app`
    : a.type === "email" ? `email the ${roles(a.roles)}${fb(a)}`
    : a.type === "monday_task" ? `create the Monday.com task "${a.title}" for the ${ROLE_LABEL[a.role] ?? "CSM"}${fb(a)}, due in ${a.due_days} days${a.one_open ? ", unless one is already open" : ""}`
    : `log a HubSpot note on the company`);
  return {
    trigger,
    condition: conds.length ? conds.join(" and ") : "Always",
    action: actions.join("; ").replace(/^./, (s) => s.toUpperCase()),
  };
}