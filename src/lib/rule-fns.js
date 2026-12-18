import { createServerFn } from "@tanstack/react-start";
import { setResponseStatus } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { ACCOUNT_FIELDS, TASK_STATUSES, TRIGGER_OPTIONS } from "@/lib/ruleOptions";

const TRIGGER_KEYS = TRIGGER_OPTIONS.map(([k]) => k);

// Rule builder: admins manage any custom rule; a lead's rules always apply to their own territory only.

const role = z.enum(["csm", "ae", "se"]);
const text = (max) => z.string().trim().max(max).optional().default("");
// Who gets it instead when the account has nobody in the chosen role ("" = nobody).
const fallback_role = z.enum(["", "csm", "ae", "se"]).optional().default("");
const action = z.discriminatedUnion("type", [
  z.object({ type: z.literal("notify"), roles: z.array(role).min(1), fallback_role, title: text(120), message: text(500) }),
  z.object({ type: z.literal("email"), roles: z.array(role).min(1), fallback_role, title: text(120), message: text(500) }),
  z.object({ type: z.literal("monday_task"), role, fallback_role, title: z.string().trim().min(2).max(200), due_days: z.number().int().min(0).max(365), one_open: z.boolean().optional().default(false) }),
  z.object({ type: z.literal("hubspot_note"), message: text(1000) }),
]);
const ruleInput = z.object({
  name: z.string().trim().min(3).max(80),
  trigger: z.object({
    type: z.enum(TRIGGER_KEYS),
    field: z.enum(Object.keys(ACCOUNT_FIELDS)).optional(),
    to: z.string().trim().max(80).optional().default(""),
  }),
  conditions: z.object({
    territory: z.enum(["", "East", "West"]).optional().default(""),
    customer_status: z.enum(["", "Prospect", "Current Customer"]).optional().default(""),
    min_amount: z.number().min(0).max(1e9).optional(),
    renewal_within_days: z.number().int().min(1).max(730).optional(),
  }).optional().default({}),
  actions: z.array(action).min(1).max(4),
}).superRefine((r, ctx) => {
  if (r.trigger.type === "account_field" && !r.trigger.field) ctx.addIssue({ code: "custom", message: "Pick which field to watch" });
  if (r.trigger.type === "account_field" && r.trigger.to && ACCOUNT_FIELDS[r.trigger.field]?.values && !ACCOUNT_FIELDS[r.trigger.field].values.includes(r.trigger.to)) ctx.addIssue({ code: "custom", message: "Unknown value" });
  if (r.trigger.type === "task_status" && r.trigger.to && !TASK_STATUSES.includes(r.trigger.to)) ctx.addIssue({ code: "custom", message: "Unknown task status" });
});

function deny(message) {
  setResponseStatus(403);
  throw Object.assign(new Error(message), { status: 403 });
}
// Executives build rules like a lead of both territories: any territory, and they manage the rules they made.
const canManage = (user) => user.role === "admin" || user.role === "executive" || (user.role === "lead" && !!user.territory);
const ownsRule = (user, rule) => user.role === "admin" || (rule.custom && rule.created_by === user.email && (user.role === "executive" || rule.config?.conditions?.territory === user.territory));

async function toRecord(user, data) {
  const { describeRule } = await import("@/lib/customRules.server");
  const config = {
    trigger: { type: data.trigger.type, ...(data.trigger.type === "account_field" ? { field: data.trigger.field } : {}), to: ["account_field", "task_status"].includes(data.trigger.type) ? data.trigger.to : "" },
    conditions: { ...data.conditions, ...(user.role === "lead" ? { territory: user.territory } : {}) },
    actions: data.actions,
  };
  return { name: data.name, config, ...describeRule(config) };
}

export const createCustomRule = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(ruleInput)
  .handler(async ({ data, context }) => {
    const user = context.user;
    if (!canManage(user)) deny("Only admins, executives and territory leads can create rules");
    const db = context.getBase44().asServiceRole.entities;
    if ((await db.AutomationRule.count({ custom: true })) >= 30) return { error: "You can have up to 30 custom rules." };
    const key = `custom_${crypto.randomUUID().slice(0, 8)}`;
    const rule = await db.AutomationRule.create({ key, custom: true, enabled: true, seeded: false, created_by: user.email, ...(await toRecord(user, data)) });
    // Record today's values right away, so the rule fires only on changes from now on.
    const { runCustomRules } = await import("@/lib/sharedSteps.server");
    await runCustomRules(db, context.getBase44());
    return { ok: true, id: rule.id };
  });

export const updateCustomRule = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string().max(64), rule: ruleInput }))
  .handler(async ({ data, context }) => {
    const user = context.user;
    const db = context.getBase44().asServiceRole.entities;
    const rule = await db.AutomationRule.get(data.id).catch(() => null);
    if (!rule?.custom) deny("Built-in rules can't be edited");
    if (!ownsRule(user, rule)) deny("You can only edit your own territory's rules");
    const before = JSON.stringify(rule.config?.trigger);
    const next = await toRecord(user, data.rule);
    // A different trigger watches different values: start it fresh so it doesn't fire on old ones.
    const fresh = JSON.stringify(next.config.trigger) !== before;
    await db.AutomationRule.update(rule.id, { ...next, ...(fresh ? { seeded: false } : {}) });
    if (fresh) {
      const old = (await db.RuleWatch.filter({ rule_key: rule.key }, { limit: 5000 })).items;
      for (const w of old) await db.RuleWatch.delete(w.id);
      const { runCustomRules } = await import("@/lib/sharedSteps.server");
      await runCustomRules(db, context.getBase44());
    }
    return { ok: true };
  });

export const deleteCustomRule = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string().max(64) }))
  .handler(async ({ data, context }) => {
    const user = context.user;
    const db = context.getBase44().asServiceRole.entities;
    const rule = await db.AutomationRule.get(data.id).catch(() => null);
    if (!rule?.custom) deny("Built-in rules can't be deleted, only turned off");
    if (!ownsRule(user, rule)) deny("You can only delete your own territory's rules");
    await db.AutomationRule.delete(rule.id);
    const old = (await db.RuleWatch.filter({ rule_key: rule.key }, { limit: 5000 })).items;
    for (const w of old) await db.RuleWatch.delete(w.id);
    return { ok: true };
  });

// Turning a rule on or off: admins any rule, a lead only their own territory's custom rules, an executive their own custom rules.
export const setCustomRuleEnabled = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string().max(64), enabled: z.boolean() }))
  .handler(async ({ data, context }) => {
    const user = context.user;
    const db = context.getBase44().asServiceRole.entities;
    const rule = await db.AutomationRule.get(data.id).catch(() => null);
    if (!rule) deny("Rule not found");
    if (user.role !== "admin" && !ownsRule(user, rule)) deny("You can only change your own territory's rules");
    await db.AutomationRule.update(rule.id, { enabled: data.enabled });
    return { ok: true };
  });