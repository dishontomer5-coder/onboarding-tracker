import { secrets } from "base44:runtime";
import { format } from "date-fns";

const API_URL = "https://api.monday.com/v2";
const PAGE_SIZE = 500;
const MAX_PAGES = 4; // up to 2,000 items per board
const ITEM_FIELDS = "id name updated_at group { title } column_values { id type text }";
const DONE = /done|complete|closed|live/i;

async function mondayQuery(query, variables) {
  const token = secrets.get("MONDAY_API_TOKEN");
  if (!token) throw new Error("The Monday.com API token is not set.");
  const res = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: token, "API-Version": "2025-04" },
    body: JSON.stringify({ query, variables }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.errors?.length || body.error_message) {
    throw new Error(body.errors?.[0]?.message ?? body.error_message ?? `Monday.com request failed (${res.status}).`);
  }
  return body.data;
}

export async function fetchBoard(boardId) {
  const data = await mondayQuery(
    `query ($ids: [ID!], $limit: Int!) { boards(ids: $ids) { id name columns { id title type } items_page(limit: $limit) { cursor items { ${ITEM_FIELDS} } } } }`,
    { ids: [boardId], limit: PAGE_SIZE },
  );
  const board = data?.boards?.[0];
  if (!board) throw new Error("Board not found, or the connected Monday.com account can't access it.");
  const items = [...board.items_page.items];
  let cursor = board.items_page.cursor;
  for (let page = 1; cursor && page < MAX_PAGES; page++) {
    const next = await mondayQuery(
      `query ($cursor: String!, $limit: Int!) { next_items_page(cursor: $cursor, limit: $limit) { cursor items { ${ITEM_FIELDS} } } }`,
      { cursor, limit: PAGE_SIZE },
    );
    items.push(...next.next_items_page.items);
    cursor = next.next_items_page.cursor;
  }
  return { id: board.id, name: board.name, columns: board.columns, items, truncated: Boolean(cursor) };
}

const toRows = (values) =>
  Object.entries(values.filter(Boolean).reduce((acc, v) => ({ ...acc, [v]: (acc[v] ?? 0) + 1 }), {}))
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count);

export function summarizeBoard(board, itemLimit) {
  const statusCol = board.columns.find((c) => c.type === "status");
  const dateCol = board.columns.find((c) => c.type === "date");
  const today = format(new Date(), "yyyy-MM-dd");
  const items = board.items.map((it) => {
    const value = (col) => (col ? it.column_values.find((v) => v.id === col.id)?.text || null : null);
    return { id: it.id, name: it.name, group: it.group?.title ?? null, status: value(statusCol), date: value(dateCol), updated_at: it.updated_at };
  });
  const isDone = (it) => it.status && DONE.test(it.status);
  return {
    configured: true,
    board: { id: board.id, name: board.name, status_column: statusCol?.title ?? null, date_column: dateCol?.title ?? null, truncated: board.truncated },
    metrics: {
      total: items.length,
      done: items.filter(isDone).length,
      overdue: items.filter((it) => it.date && it.date < today && !isDone(it)).length,
      groups: new Set(items.map((it) => it.group)).size,
    },
    statuses: toRows(items.map((it) => it.status)),
    groups: toRows(items.map((it) => it.group)),
    items: [...items].sort((a, b) => (b.updated_at ?? "").localeCompare(a.updated_at ?? "")).slice(0, itemLimit),
    fetched_at: new Date().toISOString(),
  };
}

export async function getBoardConfig(base44) {
  const [config] = await base44.asServiceRole.entities.MondayBoardConfig.list("-updated_date", 1);
  return config ?? null;
}

// Monday errors come back as a message the UI can show instead of a crash.
export async function loadBoardSummary(base44, itemLimit = 25) {
  const config = await getBoardConfig(base44);
  if (!config) return { configured: false };
  try {
    return summarizeBoard(await fetchBoard(config.board_id), itemLimit);
  } catch (error) {
    return { configured: true, error: error.message };
  }
}