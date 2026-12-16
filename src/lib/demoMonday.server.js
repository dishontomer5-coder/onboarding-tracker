import { MONDAY_SYNC_CONFIG as C, SyncError, monday } from "@/lib/mondaySync.server";
import { COL, SUBITEM_BOARD_ID, assertBoard } from "@/lib/mondayActions.server";

// Demo reset on Monday.com: only the rollout board and its subitems board, each write re-checks the item's board.
const ITEM = `id name group { id title } column_values(ids: ["${COL.stage}", "${COL.health}", "${COL.kickoff}", "${COL.golive}"]) { id text } subitems { id name board { id } column_values(ids: ["${COL.status}", "${COL.due}", "${COL.owner}"]) { id text } } updates(limit: 100) { id created_at }`;
const val = (x, col) => x.column_values?.find((c) => c.id === col)?.text?.trim() || null;
const day = (v) => v?.slice(0, 10) ?? null;

export const ITEM_FIELDS = ["stage", "plan_health", "kickoff_date", "target_go_live", "group_id"];
export const SUBITEM_FIELDS = ["status", "due_date", "owner_email"];

export async function mondaySnapshot() {
  const first = await monday(`query ($b: [ID!]) { boards(ids: $b) { items_page(limit: 100) { cursor items { ${ITEM} } } } }`, { b: [C.boardId] });
  const page = first?.boards?.[0]?.items_page;
  if (!page) throw new SyncError("Board not found or not accessible");
  const raw = [...page.items];
  let cursor = page.cursor;
  while (cursor) {
    const next = (await monday(`query ($c: String!) { next_items_page(limit: 100, cursor: $c) { cursor items { ${ITEM} } } }`, { c: cursor })).next_items_page;
    raw.push(...next.items);
    cursor = next.cursor;
  }
  const items = raw.map((i) => ({
    id: String(i.id), name: i.name, group_id: i.group?.id ?? null, group: i.group?.title ?? null,
    stage: val(i, COL.stage), plan_health: val(i, COL.health), kickoff_date: day(val(i, COL.kickoff)), target_go_live: day(val(i, COL.golive)),
  }));
  const subitems = raw.flatMap((i) => (i.subitems ?? [])
    .filter((s) => String(s.board?.id) === SUBITEM_BOARD_ID)
    .map((s) => ({ id: String(s.id), name: s.name, parent_id: String(i.id), status: val(s, COL.status), due_date: day(val(s, COL.due)), owner_email: val(s, COL.owner)?.toLowerCase() ?? null })));
  // Item updates (comments): notes, calls and field edits from the app each post one.
  const updates = raw.flatMap((i) => (i.updates ?? []).map((u) => ({ id: String(u.id), item_id: String(i.id), created_at: u.created_at })));
  return { items, subitems, updates };
}

// Deletes one update after checking that its item is on the rollout board.
export async function deleteMondayUpdate(id, itemId) {
  await assertBoard(itemId, C.boardId);
  await monday(`mutation ($id: ID!) { delete_update(id: $id) { id } }`, { id });
}

// Deleting an item also deletes its subitems.
export async function deleteMondayItem(id, board) {
  await assertBoard(id, board);
  await monday(`mutation ($id: ID!) { delete_item(item_id: $id) { id } }`, { id });
}

const label = (v) => (v ? { label: v } : {});
const date = (v) => (v ? { date: v } : {});
const ITEM_VALUE = { stage: [COL.stage, label], plan_health: [COL.health, label], kickoff_date: [COL.kickoff, date], target_go_live: [COL.golive, date] };
const owner = (v) => ({ email: v ?? "", text: v ?? "" });
const SUB_VALUE = { status: [COL.status, label], due_date: [COL.due, date], owner_email: [COL.owner, owner] };

async function setValues(board, id, map, base, fields) {
  const values = Object.fromEntries(fields.filter((f) => map[f]).map((f) => [map[f][0], map[f][1](base[f])]));
  if (!Object.keys(values).length) return;
  await monday(
    `mutation ($b: ID!, $i: ID!, $v: JSON!) { change_multiple_column_values(board_id: $b, item_id: $i, column_values: $v) { id } }`,
    { b: board, i: id, v: JSON.stringify(values) },
  );
}

// Put an item's changed columns (and group) back to the baseline values.
export async function restoreItem(id, base, fields) {
  await assertBoard(id, C.boardId);
  await setValues(C.boardId, id, ITEM_VALUE, base, fields);
  if (fields.includes("group_id") && base.group_id) {
    await monday(`mutation ($i: ID!, $g: String!) { move_item_to_group(item_id: $i, group_id: $g) { id } }`, { i: id, g: base.group_id });
  }
}

export async function restoreSubitem(id, base, fields) {
  await assertBoard(id, SUBITEM_BOARD_ID);
  await setValues(SUBITEM_BOARD_ID, id, SUB_VALUE, base, fields);
}

export { SUBITEM_BOARD_ID };
export const ROLLOUT_BOARD_ID = C.boardId;