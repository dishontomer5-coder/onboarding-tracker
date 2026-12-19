import { APP_URL, emailOwners, notify, ownerEmails, runRule, safe } from "@/lib/automationCore.server";

// The day count in a reason ("Deal closes in 36 days, …") changes daily; it doesn't make a new alert.
export const normReason = (reason) => (reason ?? "").replace(/\d+/g, "#").trim();

// Direct sync notifications, independent of the owner automation and its switch.
export async function notifyLeads(base44, alerts) {
  const db = base44.asServiceRole.entities;
  const leads = await db.User.list('created_date', 1000);
  for (const { account, flags } of alerts) {
    if (!account.territory) continue;
    const emails = [...new Set(leads.filter(u => u.role === 'lead' && u.team === 'Onboarding' && u.territory === account.territory).map(u => u.email).filter(Boolean))];
    if (!emails.length) continue;
    const body = flags.join('; ');
    await notify(db, emails, { account, title: `${account.account_name} needs attention`, body });
    await emailOwners(base44, emails, 'AttentionAlert', {
      account_name: safe(account.account_name), reason: safe(body), link: `${APP_URL}/accounts/${account.id}`,
    });
  }
}

// R2: called with accounts whose attention just turned on or whose reason changed to a new value.
export async function fireAttentionAlerts(base44, accounts) {
  const db = base44.asServiceRole.entities;
  for (const account of accounts) {
    await runRule(db, { key: "attention_alert", account, dedup_key: `attention_alert:${account.id}:${normReason(account.attention_reason)}` }, async () => {
      const emails = ownerEmails(account, ["csm_email", "ae_email", "se_email"]);
      if (!emails.length) return "Account has no owners, nobody to notify";
      const title = `${account.account_name} needs attention`;
      await notify(db, emails, { account, title, body: account.attention_reason });
      const sent = await emailOwners(base44, emails, "AttentionAlert", {
        account_name: safe(account.account_name),
        reason: safe(account.attention_reason),
        link: `${APP_URL}/accounts/${account.id}`,
      });
      return `Notified ${emails.length} owner(s) in the app; email accepted for ${sent} of ${emails.length}`;
    });
  }
}