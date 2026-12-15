import { AutomationError, SYSTEM_ACTOR, notify, ownerEmails, runRule } from "@/lib/automationCore.server";
import { startRolloutCore } from "@/lib/rolloutCore.server";
import { computeAttention } from "@/lib/sharedSteps.server";

// R1: the account's deal just became Closed Won. Starts the rollout as the system when there is none yet.
export async function onClosedWon(base44, account) {
  const db = base44.asServiceRole.entities;
  return runRule(db, { key: "closed_won_start_rollout", account, dedup_key: `closed_won_start_rollout:${account.id}:${account.hubspot_deal_id ?? ""}` }, async () => {
    if (account.has_rollout) return "Account already has a rollout, nothing to start";
    if (!account.domain) throw new AutomationError("Account has no domain, couldn't start the rollout");
    const res = await startRolloutCore(base44, account, SYSTEM_ACTOR);
    if (res.error) throw new AutomationError("Couldn't start the rollout on Monday.com");
    await notify(db, ownerEmails(account, ["csm_email", "ae_email"]), {
      account,
      title: `Rollout started for ${account.account_name}`,
      body: `The deal reached Closed Won, so a rollout was started on Monday.com with ${res.subitem_ids.length} tasks.`,
    });
    await computeAttention(db, base44);
    return `Rollout started on Monday.com (item ${res.monday_item_id}, ${res.subitem_ids.length} tasks)`;
  });
}