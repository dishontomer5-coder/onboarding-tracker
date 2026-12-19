import { getCaller, loadAsCaller } from "@/lib/actionCore.server";

// Read-only lookups for the assistant. Every read uses the caller's own client (never service role),
// so the access rules decide what exists for them. Results carry no email addresses.

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const contains = (s) => ({ $regex: escapeRegex(s), $options: "i" });
const exact = (s) => ({ $regex: `^${escapeRegex(s)}$`, $options: "i" });
const getVisible = (base44, id) => base44.entities.Account.get(id).catch((e) => { if (e?.status === 404) return null; throw e; });

// Today in the team's time zone, so "Friday" or "overdue" means the same thing for everyone.
export function teamToday(now = new Date()) {
  const timeZone = "Asia/Jerusalem";
  return {
    today: new Intl.DateTimeFormat("en-CA", { timeZone }).format(now),
    weekday: new Intl.DateTimeFormat("en-US", { timeZone, weekday: "long" }).format(now),
  };
}

// Accounts whose name or domain contains the text, or that have a contact with that name.
export async function findAccounts(base44, { q }) {
  const { Account, Contact } = base44.entities;
  const text = q.trim();
  const words = text.split(/\s+/);
  const contactQuery = words.length > 1
    ? { first_name: exact(words[0]), last_name: exact(words.slice(1).join(" ")) }
    : { $or: [{ first_name: exact(text) }, { last_name: exact(text) }] };
  const [companies, contacts] = await Promise.all([
    Account.filter({ $or: [{ account_name: contains(text) }, { domain: contains(text) }] }, { limit: 10 }),
    Contact.filter({ ...contactQuery, is_archived: { $ne: true } }, { limit: 10 }),
  ]);
  const byId = new Map(companies.items.map((a) => [a.id, a]));
  const ids = [...new Set(contacts.items.map((c) => c.account_id).filter((id) => id && !byId.has(id)))];
  for (const a of await Promise.all(ids.map((id) => getVisible(base44, id)))) if (a) byId.set(a.id, a);
  const matches = [...byId.values()].map((a) => ({
    account_id: a.id,
    account_name: a.account_name,
    domain: a.domain ?? null,
    territory: a.territory ?? null,
    matched_contacts: contacts.items.filter((c) => c.account_id === a.id).map((c) => ({ name: [c.first_name, c.last_name].filter(Boolean).join(" "), job_title: c.job_title ?? null })),
  }));
  return { matches };
}

// HubSpot's deal type labels for its built-in values; any other value (e.g. a custom renewal type) passes through as HubSpot sends it.
const DEAL_TYPES = { newbusiness: "New business", existingbusiness: "Existing business" };

const ownerRole = (email, me) => (!email ? "none" : email.toLowerCase() === me ? "you" : "assigned");

// A task owner's role on this account (CSM, AE, SE), worked out from the account team, never guessed.
const TEAM_ROLES = [["csm_email", "CSM"], ["ae_email", "AE"], ["se_email", "SE"]];
function taskOwnerRole(email, account, me) {
  if (!email) return "none";
  const e = email.toLowerCase();
  const roles = TEAM_ROLES.filter(([f]) => account[f]?.toLowerCase() === e).map(([, r]) => r).join(" and ");
  if (e === me) return roles ? `you (${roles})` : "you";
  return roles || "not on the account team";
}

// Everything a briefing needs for one account, in one call.
export async function accountBrief(base44, { account_id }) {
  const [user, a] = await Promise.all([getCaller(base44), loadAsCaller(base44, "Account", account_id)]);
  const me = user.email?.toLowerCase();
  const { today } = teamToday();
  const rollout = !!a.has_rollout && !!a.monday_item_id;
  const [activities, tasks] = await Promise.all([
    base44.entities.Activity.filter({ account_id: a.id, kind: { $in: ["call", "meeting", "note"] } }, { sort: "-created_at", limit: 5 }),
    rollout ? base44.entities.OnboardingTask.filter({ account_monday_item_id: a.monday_item_id, is_archived: { $ne: true }, status: { $ne: "Done" } }, { sort: "due_date", limit: 20 }) : { items: [] },
  ]);
  const openTasks = tasks.items.map((t) => ({ task_id: t.id, title: t.title, status: t.status, due_date: t.due_date ?? null, overdue: !!t.due_date && t.due_date < today, owner: taskOwnerRole(t.owner_email, a, me) }));
  return {
    account: { account_id: a.id, account_name: a.account_name, domain: a.domain ?? null, customer_status: a.customer_status ?? null, territory: a.territory ?? null, in_hubspot: a.in_hubspot !== false, attention_reason: a.attention_flag ? a.attention_reason ?? null : null },
    owners: { csm: ownerRole(a.csm_email, me), ae: ownerRole(a.ae_email, me), se: ownerRole(a.se_email, me) },
    deal: a.deal_name ? { name: a.deal_name, type: a.deal_type ? DEAL_TYPES[a.deal_type] ?? a.deal_type : null, stage: a.deal_stage ?? null, amount: a.deal_amount ?? null, close_date: a.deal_close_date ?? null, is_closed: !!a.deal_is_closed, is_closed_won: !!a.deal_is_closed_won } : null,
    rollout: rollout ? { stage: a.stage ?? null, health: a.plan_health ?? null, kickoff_date: a.kickoff_date ?? null, target_go_live: a.target_go_live ?? null } : null,
    open_tasks: openTasks,
    open_recovery_task: openTasks.find((t) => /^recovery plan/i.test(t.title)) ?? null,
    erp: a.erp_customer_number ? { open_balance: a.erp_open_balance ?? null, overdue_amount: a.erp_overdue_amount ?? null, oldest_overdue_due_date: a.erp_oldest_overdue_due_date ?? null, credit_hold: !!a.erp_credit_hold, credit_limit: a.erp_credit_limit ?? null, last_payment_date: a.erp_last_payment_date ?? null, synced_at: a.erp_synced_at ?? null } : null,
    recent_activities: activities.items.map((x) => ({ kind: x.kind, source: x.source ?? "app", title: x.title ?? null, body: x.body?.slice(0, 300) ?? null, contact_name: x.contact_name ?? null, created_at: x.created_at ?? null })),
    today,
  };
}