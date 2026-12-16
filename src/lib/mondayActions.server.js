import { MONDAY_SYNC_CONFIG as C, SyncError, monday } from "@/lib/mondaySync.server";

// The only boards this app may write to: the rollout board and its subitems board.
export const SUBITEM_BOARD_ID = "18441070156";
const ALLOWED_BOARDS = new Set([C.boardId, SUBITEM_BOARD_ID]);
export const COL = { domain: "text_mm9b3skz", stage: "color_mm9bweph", health: "color_mm9b712", kickoff: "date_mm9bmhc2", golive: "date_mm9brrv1", status: "status", due: "date0", owner: "email_mm9b9p2" };
const ITEM_OUT = `id name group { id title } column_values(ids: ["${COL.stage}", "${COL.health}", "${COL.kickoff}", "${COL.golive}"]) { id text }`;
const SUB_OUT = `id name board { id } column_values(ids: ["${COL.status}", "${COL.due}", "${COL.owner}"]) { id text }`;

const val = (item, col) => item.column_values?.find((c) => c.id === col)?.text?.trim() || null;
export const itemFields = (item) => ({
  monday_item_id: String(item.id),
  monday_group_id: item.group?.id ?? null,
  monday_group: item.group?.title ?? null,
  stage: val(item, COL.stage),
  plan_health: val(item, COL.health),
  kickoff_date: val(item, COL.kickoff)?.slice(0, 10) ?? null,
  target_go_live: val(item, COL.golive)?.slice(0, 10) ?? null,
});
export const subitemFields = (s) => ({ monday_item_id: String(s.id), title: s.name, status: val(s, COL.status), due_date: val(s, COL.due)?.slice(0, 10) ?? null, owner_email: val(s, COL.owner)?.toLowerCase() ?? null });

export async function assertBoard(itemId, expected) {
  const data = await monday(`query ($ids: [ID!]) { items(ids: $ids) { board { id } } }`, { ids: [itemId] });
  const board = String(data?.items?.[0]?.board?.id ?? "");
  if (!ALLOWED_BOARDS.has(board) || board !== expected) throw new SyncError("Item is not on the rollout board");
}

export async function updateItemDates(itemId, { kickoff_date, target_go_live }) {
  await assertBoard(itemId, C.boardId);
  const values = {};
  if (kickoff_date) values[COL.kickoff] = { date: kickoff_date };
  if (target_go_live) values[COL.golive] = { date: target_go_live };
  const data = await monday(
    `mutation ($board: ID!, $item: ID!, $values: JSON!) { change_multiple_column_values(board_id: $board, item_id: $item, column_values: $values) { ${ITEM_OUT} } }`,
    { board: C.boardId, item: itemId, values: JSON.stringify(values) },
  );
  return itemFields(data.change_multiple_column_values);
}

export async function updateSubitem(itemId, { status, due_date, owner_email }) {
  await assertBoard(itemId, SUBITEM_BOARD_ID);
  const values = {};
  if (status) values[COL.status] = { label: status };
  if (due_date) values[COL.due] = { date: due_date };
  if (owner_email) values[COL.owner] = { email: owner_email, text: owner_email };
  const data = await monday(
    `mutation ($board: ID!, $item: ID!, $values: JSON!) { change_multiple_column_values(board_id: $board, item_id: $item, column_values: $values) { ${SUB_OUT} } }`,
    { board: SUBITEM_BOARD_ID, item: itemId, values: JSON.stringify(values) },
  );
  return subitemFields(data.change_multiple_column_values);
}

export async function createSubitem(parentId, name, dueDate, ownerEmail) {
  await assertBoard(parentId, C.boardId);
  const values = { [COL.status]: { label: "Not started" }, [COL.due]: { date: dueDate } };
  if (ownerEmail) values[COL.owner] = { email: ownerEmail, text: ownerEmail };
  const data = await monday(
    `mutation ($parent: ID!, $name: String!, $values: JSON!) { create_subitem(parent_item_id: $parent, item_name: $name, column_values: $values) { ${SUB_OUT} } }`,
    { parent: parentId, name, values: JSON.stringify(values) },
  );
  const sub = data.create_subitem;
  if (String(sub?.board?.id) !== SUBITEM_BOARD_ID) throw new SyncError("Subitem was created on an unexpected board");
  return subitemFields(sub);
}

// An existing item on the rollout board with this domain (so starting a rollout twice reuses it).
export async function findItemByDomain(domain) {
  const data = await monday(
    `query ($board: ID!, $col: String!, $value: String!) { items_page_by_column_values(board_id: $board, limit: 5, columns: [{ column_id: $col, column_values: [$value] }]) { items { ${ITEM_OUT} subitems { ${SUB_OUT} } } } }`,
    { board: C.boardId, col: COL.domain, value: domain },
  );
  return data.items_page_by_column_values?.items?.[0] ?? null;
}

export async function createRolloutItem({ name, domain, kickoff, golive }) {
  const groups = (await monday(`query ($ids: [ID!]) { boards(ids: $ids) { groups { id } } }`, { ids: [C.boardId] }))?.boards?.[0]?.groups ?? [];
  if (!groups[0]) throw new SyncError("Rollout board has no groups");
  const values = { [COL.domain]: domain, [COL.stage]: { label: "Kickoff" }, [COL.health]: { label: "On track" }, [COL.kickoff]: { date: kickoff }, [COL.golive]: { date: golive } };
  const data = await monday(
    `mutation ($board: ID!, $group: String!, $name: String!, $values: JSON!) { create_item(board_id: $board, group_id: $group, item_name: $name, column_values: $values) { ${ITEM_OUT} subitems { ${SUB_OUT} } } }`,
    { board: C.boardId, group: groups[0].id, name, values: JSON.stringify(values) },
  );
  return data.create_item;
}

// Re-read one item (rollout board) or subitem (its subitems board) for the webhook; null if it is on any other board.
export async function fetchBoardRecord(itemId) {
  const data = await monday(
    `query ($ids: [ID!]) { items(ids: $ids) { ${ITEM_OUT} board { id } parent_item { id board { id } } domain: column_values(ids: ["${COL.domain}"]) { text } sub: column_values(ids: ["${COL.status}", "${COL.due}", "${COL.owner}"]) { id text } } }`,
    { ids: [itemId] },
  );
  const item = data?.items?.[0];
  const board = String(item?.board?.id ?? "");
  if (board === C.boardId) return { kind: "item", fields: itemFields(item), domain: item.domain?.[0]?.text?.trim().toLowerCase() || null };
  if (board === SUBITEM_BOARD_ID && String(item.parent_item?.board?.id) === C.boardId) {
    return { kind: "subitem", fields: subitemFields({ ...item, column_values: item.sub }), parentId: String(item.parent_item.id) };
  }
  return null;
}

export async function postItemUpdate(itemId, body) {
  await assertBoard(itemId, C.boardId);
  const data = await monday(`mutation ($item: ID!, $body: String!) { create_update(item_id: $item, body: $body) { id } }`, { item: itemId, body });
  return String(data.create_update.id);
}