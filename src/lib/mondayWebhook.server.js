import { secrets } from "base44:runtime";
import { MONDAY_SYNC_CONFIG as C, monday } from "@/lib/mondaySync.server";
import { fetchBoardRecord } from "@/lib/mondayActions.server";
import { computeAttention } from "@/lib/sharedSteps.server";
import { AutomationError, runRule } from "@/lib/automationCore.server";

export const WEBHOOK_EVENTS = ["change_column_value", "create_item"];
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
export async function processMondayEvent(base44, event) {
  const db = base44.asServiceRole.entities;
  const itemId = String(event?.pulseId ?? "");
  if (!/^\d+$/.test(itemId)) return "ignored";
  if (String(event.boardId) !== C.boardId && String(event.parentItemBoardId ?? "") !== C.boardId) return "ignored_other_board";

  const since = new Date(Date.now() - OWN_WINDOW_MS).toISOString();
  const own = await db.ChangeLog.count({ monday_item_id: itemId, changed_at: { $gte: since } });
  if (own) return "ignored_own_change";
  // A demo reset in progress (or just finished) causes these deliveries itself.
  const resetting = await db.DemoBaseline.count({ reset_until: { $gt: new Date().toISOString() } });
  if (resetting) return "ignored_own_change";

  const key = "monday_live_update";
  const record = await fetchBoardRecord(itemId).catch(() => undefined);
  if (record === undefined) {
    await runRule(db, { key, owners: {} }, async () => { throw new AutomationError("Couldn't read the item from Monday.com"); });
    return "failed";
  }
  if (!record) return "ignored_other_board";

  const byItem = async (id) => (await db.Account.filter({ monday_item_id: id }, { limit: 1 })).items[0];
  const task = record.kind === "subitem" ? (await db.OnboardingTask.filter({ monday_item_id: itemId }, { limit: 1 })).items[0] : null;
  let account = await byItem(record.kind === "subitem" ? record.parentId : itemId);
  if (!account && record.kind === "item" && record.domain) account = (await db.Account.filter({ domain: record.domain }, { limit: 1 })).items[0];
  if (!account || (record.kind === "subitem" && !task)) {
    await runRule(db, { key, owners: {} }, async () => "No matching record yet; the next sync will add it");
    return "no_match";
  }

  const run = await runRule(db, { key, account }, async () => {
    if (task) {
      await db.OnboardingTask.update(task.id, { title: record.fields.title, status: record.fields.status, due_date: record.fields.due_date });
      return `Task "${task.title}" updated from Monday.com`;
    }
    await db.Account.update(account.id, { ...record.fields, has_rollout: true });
    await computeAttention(db, base44);
    return `${account.account_name} updated from Monday.com`;
  });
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