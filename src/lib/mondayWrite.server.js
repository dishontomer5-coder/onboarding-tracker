import { MONDAY_SYNC_CONFIG as C, SyncError, monday } from "@/lib/mondaySync.server";
import { SUBITEM_BOARD_ID, assertBoard } from "@/lib/mondayActions.server";

// entity field -> monday column id (reverse of the sync mapping)
const columnOf = (map, field) => Object.entries(map).find(([, f]) => f === field)?.[0];
export const ACCOUNT_COLUMN = { stage: columnOf(C.account, "stage"), plan_health: columnOf(C.account, "plan_health") };
export const TASK_STATUS_COLUMN = columnOf(C.task, "status");

const SET_VALUE = `mutation ($board: ID!, $item: ID!, $col: String!, $value: String, $body: String!) {
  change_simple_column_value(board_id: $board, item_id: $item, column_id: $col, value: $value) { id }
  create_update(item_id: $item, body: $body) { id }
}`;
const MOVE = `mutation ($item: ID!, $group: String!, $body: String!) {
  move_item_to_group(item_id: $item, group_id: $group) { id }
  create_update(item_id: $item, body: $body) { id }
}`;

const note = (label, value, who) => `${label} changed to "${value}" by ${who} via Onboarding Tracker`;

// Each call changes the item and posts a comment naming the person, in one request.
// Only the rollout board and its subitems board may be written to.
export async function setColumn({ itemId, column, label, value, who, isSubitem }) {
  const board = isSubitem ? SUBITEM_BOARD_ID : C.boardId;
  await assertBoard(itemId, board);
  await monday(SET_VALUE, { board, item: itemId, col: column, value, body: note(label, value, who) });
}

export async function moveToGroup({ itemId, groupId, groupTitle, who }) {
  await assertBoard(itemId, C.boardId);
  await monday(MOVE, { item: itemId, group: groupId, body: note("Group", groupTitle, who) });
}

export { SyncError };