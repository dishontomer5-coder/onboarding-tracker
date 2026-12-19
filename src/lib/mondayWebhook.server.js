import { secrets } from "base44:runtime";
import { MONDAY_SYNC_CONFIG as C, monday } from "@/lib/mondaySync.server";
import { SUBITEM_BOARD_ID } from "@/lib/mondayActions.server";
import { fetchBoardRecord } from "@/lib/mondayActions.server";
import { computeAttention } from "@/lib/sharedSteps.server";
import { AutomationError, runRule } from "@/lib/automationCore.server";
import { sleep } from "@/lib/syncUtils.server";

// Everything a user can do on the board: edit, rename, add, delete, archive and restore items and their subitems (tasks).
export const WEBHOOK_EVENTS = [
  "change_column_value", "change_name", "create_item", "item_deleted", "item_archived", "item_restored",
  "create_subitem", "change_subitem_column_value", "change_subitem_name", "subitem_deleted", "subitem_archived",
];
export const WEBHOOK_PATH = "/api/public-routes/monday-webhook/";
const OWN_WINDOW_MS = 3 * 60 * 1000;

export const webhookSecret = () => secrets.get("MONDAY_WEBHOOK_SECRET") || null;

// Constant-time compare of the path secret.
export function secretMatches(given) {
  const secret = webhookSecret();
  if (!secret || typeof given !== "string" || given.length !== secret.length) return false;
  let diff = 0;
  for (let i = 0; i < secret.length; i++) diff |= secret.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}

// R4: the payload is never trusted; only its item id is used to re-read the item from Monday.com.
// Returns the WebhookEvent status.
// Re-reads an item's state from Monday.com: "active", "archived" or "deleted" (null if Monday.com has no such item).
async function itemState(itemId) {
  const data = await monday(`query ($ids: [ID!]) { items(ids: $ids) { state board { id } } }`, { ids: [itemId] });
  const item = data?.items?.[0];
  return item ? { state: item.state, board: String(item.board?.id ?? "") } : null;
}

const CLEARED = {
  has_rollout: false, monday_item_id: null, monday_group_id: null, monday_group: null, rollout_status: null, rollout_claimed_at: null,
  stage: null, plan_health: null, kickoff_date: null, target_go_live: null,
};

// An item or subitem was deleted or archived on the board: the account loses its rollout, or the task goes.
async function removeRecord(db, base44, itemId, key) {
  const task = (await db.OnboardingTask.filter({ monday_item_id: itemId }, { limit: 1 })).items[0];
  if (task) {
    const account = (await db.Account.filter({ monday_item_id: task.account_monday_item_id }, { limit: 1 })).items[0];
    const run = await runRule(db, { key, account, owners: account ? undefined : {} }, async () => {
      await db.OnboardingTask.delete(task.id);
      await computeAttention(db, base44);
      return `Task "${task.title}" removed on Monday.com`;
    });
    return run.status === "success" ? "processed" : run.status;
  }
  const account = (await db.Account.filter({ monday_item_id: itemId }, { limit: 1 })).items[0];
  if (!account) return "no_match";
  const run = await runRule(db, { key, account }, async () => {
    const tasks = (await db.OnboardingTask.filter({ account_monday_item_id: itemId }, { limit: 500 })).items;
    for (const t of tasks) await db.OnboardingTask.delete(t.id);
    await db.Account.update(account.id, CLEARED);
    await computeAttention(db, base44);
    return `${account.account_name}: rollout removed on Monday.com`;
  });
  return run.status === "success" ? "processed" : run.status;
}

// R4: the payload is never trusted; only its item id is used to re-read the item from Monday.com.
// Returns the WebhookEvent status.
export async function processMondayEvent(base44, event) {
  const db = base44.asServiceRole.entities;
  const itemId = String(event?.pulseId ?? event?.itemId ?? "");
  if (!/^\d+$/.test(itemId)) return "ignored";
  const boards = [String(event.boardId ?? ""), String(event.parentItemBoardId ?? "")];
  if (!boards.includes(C.boardId) && !boards.includes(SUBITEM_BOARD_ID)) return "ignored_other_board";

  const since = new Date(Date.now() - OWN_WINDOW_MS).toISOString();
  const own = await db.ChangeLog.count({ monday_item_id: itemId, changed_at: { $gte: since } });
  if (own) return "ignored_own_change";
  // A demo reset in progress (or just finished) causes these deliveries itself.
  const resetting = await db.DemoBaseline.count({ reset_until: { $gt: new Date().toISOString() } });
  if (resetting) return "ignored_own_change";

  const key = "monday_live_update";
  // Deleted or archived: confirmed with Monday.com, never taken from the payload.
  const st = await itemState(itemId).catch(() => undefined);
  if (st === undefined) {
    await runRule(db, { key, owners: {} }, async () => { throw new AutomationError("Couldn't read the item from Monday.com"); });
    return "failed";
  }
  if (st && st.board !== C.boardId && st.board !== SUBITEM_BOARD_ID) return "ignored_other_board";
  if (!st || st.state !== "active") return removeRecord(db, base44, itemId, key);

  const record = await fetchBoardRecord(itemId).catch(() => undefined);
  if (record === undefined) {
    await runRule(db, { key, owners: {} }, async () => { throw new AutomationError("Couldn't read the item from Monday.com"); });
    return "failed";
  }
  if (!record) return "ignored_other_board";

  const byItem = async (id) => (await db.Account.filter({ monday_item_id: id }, { limit: 1 })).items[0];
  const findTask = async () => (await db.OnboardingTask.filter({ monday_item_id: itemId }, { limit: 1 })).items[0];
  let task = record.kind === "subitem" ? await findTask() : null;
  if (record.kind === "subitem" && !task) {
    // A subitem the app itself just created (Add task, Start rollout) is saved by the app a moment later:
    // wait, then look again, so the same task is never added twice.
    await sleep(15000);
    task = await findTask();
    if (!task && (await db.ChangeLog.count({ monday_item_id: itemId }))) return "ignored_own_change";
  }
  let account = await byItem(record.kind === "subitem" ? record.parentId : itemId);
  if (!account && record.kind === "item" && record.domain) account = (await db.Account.filter({ domain: record.domain }, { limit: 1 })).items[0];
  if (!account) {
    await runRule(db, { key, owners: {} }, async () => "No matching account yet; the next sync will add it");
    return "no_match";
  }

  const run = await runRule(db, { key, account }, async () => {
    if (record.kind === "subitem") {
      const fields = { title: record.fields.title, status: record.fields.status, due_date: record.fields.due_date, owner_email: record.fields.owner_email };
      if (task) {
        await db.OnboardingTask.update(task.id, { ...fields, is_archived: false });
        return `Task "${fields.title}" updated from Monday.com`;
      }
      // A task added (or restored) on Monday.com: it carries the account's owners so access follows the account.
      await db.OnboardingTask.create({
        ...fields, monday_item_id: itemId, account_monday_item_id: record.parentId, is_archived: false,
        csm_email: account.csm_email ?? null, ae_email: account.ae_email ?? null, se_email: account.se_email ?? null, territory: account.territory ?? null,
      });
      return `Task "${fields.title}" added from Monday.com`;
    }
    await db.Account.update(account.id, { ...record.fields, has_rollout: true });
    await computeAttention(db, base44);
    return `${account.account_name} updated from Monday.com`;
  });
  if (record.kind === "subitem" && run.status === "success") await computeAttention(db, base44);
  return run.status === "success" ? "processed" : run.status;
}

export async function listBoardWebhooks() {
  const data = await monday(`query ($board: ID!) { webhooks(board_id: $board) { id event } }`, { board: C.boardId });
  return (data?.webhooks ?? []).map((w) => ({ id: String(w.id), event: w.event }));
}

export async function createBoardWebhook(url, event) {
  const data = await monday(`mutation ($board: ID!, $url: String!, $event: WebhookEventType!) { create_webhook(board_id: $board, url: $url, event: $event) { id } }`, { board: C.boardId, url, event });
  return String(data.create_webhook.id);
}

export async function deleteBoardWebhook(id) {
  await monday(`mutation ($id: ID!) { delete_webhook(id: $id) { id } }`, { id });
}