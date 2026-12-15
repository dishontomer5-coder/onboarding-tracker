import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { logChange, upstream } from "@/lib/actionCore.server";
import { updateItemDates } from "@/lib/mondayActions.server";
import { computeAttention } from "@/lib/sharedSteps.server";
import { addTaskAction, loadAccount, startRolloutAction } from "@/lib/accountActions.server";

const DATE = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const updateRolloutDates = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().max(64), kickoff_date: DATE.optional(), target_go_live: DATE.optional() }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const { user, account } = await loadAccount(base44, data.id);
    const changes = {};
    if (data.kickoff_date && data.kickoff_date !== account.kickoff_date) changes.kickoff_date = data.kickoff_date;
    if (data.target_go_live && data.target_go_live !== account.target_go_live) changes.target_go_live = data.target_go_live;
    if (!Object.keys(changes).length) return { ok: true };
    const res = await upstream("monday", () => updateItemDates(account.monday_item_id, changes));
    if (res.error) return { error: res.error };
    const db = base44.asServiceRole.entities;
    const saved = { kickoff_date: res.value.kickoff_date, target_go_live: res.value.target_go_live };
    await db.Account.update(account.id, saved);
    for (const [field, label] of [["kickoff_date", "Kickoff date"], ["target_go_live", "Target go-live"]]) {
      if (field in changes) await logChange(db, user, { account, field: label, old_value: account[field], new_value: saved[field], target: "monday" });
    }
    await computeAttention(db, base44);
    return { ok: true };
  });

export const startRollout = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().max(64) }))
  .handler(({ data, context }) => startRolloutAction(context.getBase44(), data));

export const addTask = createServerFn({ method: "POST" })
  .validator(z.object({ account_id: z.string().max(64), title: z.string().trim().min(1).max(200), due_date: DATE }))
  .handler(({ data, context }) => addTaskAction(context.getBase44(), data));