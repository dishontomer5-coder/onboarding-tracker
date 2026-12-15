import { escapeHtml, ownerFields } from "@/lib/actionCore.server";

// Shared steps for every automation rule. All writes use the service role; callers decide when a rule fires.

export const APP_URL = "https://onboard-brainy-path-pro.base44.app";
export const SYSTEM_ACTOR = { email: "automation", full_name: "Automation" };

// Messages we write ourselves; anything else becomes a generic failure detail.
export class AutomationError extends Error {}

export const ownerEmails = (account, fields) =>
  [...new Set(fields.map((f) => account?.[f]?.trim().toLowerCase()).filter(Boolean))];

function recordRun(db, { rule_key, account, owners, status, detail, dedup_key }) {
  return db.AutomationRun.create({
    rule_key,
    account_id: account?.id ?? null,
    account_name: account?.account_name ?? null,
    status,
    detail,
    dedup_key: dedup_key ?? null,
    created_at: new Date().toISOString(),
    ...(owners ?? ownerFields(account ?? {})),
  });
}

// Runs one rule and writes exactly one AutomationRun: skipped when the rule is off or already done
// for this dedup key, success with work()'s detail, or failed with a generic detail.
export async function runRule(db, { key, account, owners, dedup_key }, work) {
  const base = { rule_key: key, account, owners, dedup_key };
  const rule = (await db.AutomationRule.filter({ key }, { limit: 1 })).items[0];
  if (!rule?.enabled) return recordRun(db, { ...base, status: "skipped", detail: "Rule is turned off" });
  if (dedup_key && (await db.AutomationRun.count({ dedup_key, status: "success" }))) {
    return recordRun(db, { ...base, status: "skipped", detail: "Already done before, not repeated" });
  }
  try {
    const detail = await work();
    return recordRun(db, { ...base, status: "success", detail });
  } catch (error) {
    const detail = error instanceof AutomationError ? error.message : "Something went wrong";
    return recordRun(db, { ...base, status: "failed", detail });
  }
}

export async function notify(db, emails, { account, title, body }) {
  if (!emails.length) return;
  const created_at = new Date().toISOString();
  await db.Notification.bulkCreate(emails.map((recipient_email) => ({
    recipient_email, account_id: account?.id ?? null, title, body, link: account ? `/accounts/${account.id}` : "/automations", read: false, created_at,
  })));
}

// Sends a template only to the given owner emails. Returns how many were accepted.
export async function emailOwners(base44, emails, template_name, variables) {
  let sent = 0;
  for (const to of emails) {
    const res = await base44.asServiceRole.integrations.Core.SendEmail({ to, template_name, variables, category: "transactional" }).catch(() => null);
    if (res && res.success !== false) sent++;
  }
  return sent;
}

export const safe = (s) => escapeHtml(String(s ?? ""));