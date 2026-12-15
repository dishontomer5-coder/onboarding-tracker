import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { canEditDeal } from "@/lib/permissions";
import { fail, getCaller, loadAsCaller, logChange, upstream } from "@/lib/actionCore.server";
import { hubspotWriter } from "@/lib/hubspot.server";
import { dealStages, patchDeal } from "@/lib/hubspotActions.server";
import { dealFields } from "@/lib/hubspotSync.server";
import { computeAttention } from "@/lib/sharedSteps.server";
import { onClosedWon } from "@/lib/closedWon.server";

async function loadDeal(base44, id) {
  const user = await getCaller(base44);
  const account = await loadAsCaller(base44, "Account", id);
  if (!canEditDeal(user, account)) fail(403, "You can't edit this deal");
  if (!account.hubspot_deal_id) fail(400, "This account has no HubSpot deal");
  return { user, account };
}

// Stage labels of the deal's own pipeline, for the Deal card's picker.
export const getDealStages = createServerFn({ method: "GET" })
  .validator(z.object({ id: z.string().max(64) }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const { account } = await loadDeal(base44, data.id);
    const res = await upstream("hubspot", async () => dealStages(await hubspotWriter(base44), account.hubspot_deal_id));
    if (res.error) return { error: "Couldn't load deal stages from HubSpot." };
    return { stages: res.value.map((s) => s.label) };
  });

const FIELDS = [
  ["deal_stage", "Deal stage"],
  ["deal_amount", "Deal amount"],
  ["deal_close_date", "Deal close date"],
];

export const updateDeal = createServerFn({ method: "POST" })
  .validator(z.object({
    id: z.string().max(64),
    stage: z.string().max(200).optional(),
    amount: z.number().min(0).max(1e12).optional(),
    close_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const { user, account } = await loadDeal(base44, data.id);
    const wantStage = data.stage !== undefined && data.stage !== account.deal_stage;
    const wantAmount = data.amount !== undefined && data.amount !== account.deal_amount;
    const wantClose = data.close_date !== undefined && data.close_date !== account.deal_close_date;
    if (!wantStage && !wantAmount && !wantClose) return { ok: true };

    const res = await upstream("hubspot", async () => {
      const hs = await hubspotWriter(base44);
      const stages = await dealStages(hs, account.hubspot_deal_id);
      const props = {};
      if (wantStage) {
        const stage = stages.find((s) => s.label === data.stage);
        if (!stage) throw new Error("Unknown stage");
        props.dealstage = stage.id;
      }
      if (wantAmount) props.amount = String(data.amount);
      if (wantClose) props.closedate = `${data.close_date}T00:00:00.000Z`;
      const deal = await patchDeal(hs, account.hubspot_deal_id, props);
      return dealFields(deal, new Map(stages.map((s) => [s.id, s.label])));
    });
    if (res.error) return { error: res.error };

    const db = base44.asServiceRole.entities;
    await db.Account.update(account.id, res.value);
    const wanted = { deal_stage: wantStage, deal_amount: wantAmount, deal_close_date: wantClose };
    for (const [field, label] of FIELDS) {
      if (wanted[field]) await logChange(db, user, { account, field: label, old_value: account[field], new_value: res.value[field], target: "hubspot" });
    }
    await computeAttention(db, base44);
    // R1: the deal just became Closed Won from the app.
    if (res.value.deal_is_closed_won && !account.deal_is_closed_won && !account.has_rollout) {
      const run = await onClosedWon(base44, { ...account, ...res.value });
      return { ok: true, automation: run.status === "success" ? "Rollout started automatically" : null };
    }
    return { ok: true };
  });