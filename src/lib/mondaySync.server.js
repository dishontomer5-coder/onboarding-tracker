import { secrets } from "base44:runtime";
import { PLAN_HEALTH, STAGES } from "@/lib/constants";
import { SyncError, changed, listAll, normDomain, recordSyncRun, sleep, upsertAccounts, writeAll } from "@/lib/syncUtils.server";
import { computeAttention, copyOwnersToTasks } from "@/lib/sharedSteps.server";

export { SyncError };

// mondaySync: rollout work from one monday.com board. Items update the Monday.com fields of the
// Account with the same domain; subitems become OnboardingTask records.
export const MONDAY_SYNC_CONFIG = {
  apiUrl: "https://api.monday.com/v2",
  boardId: "18441069410",
  pageSize: 100,
  maxRetries: 3,
  // monday column id -> field (id and name are mapped separately). domain is used only to match the Account.
  account: {
    color_mm9bweph: "stage",
    color_mm9b712: "plan_health",
    date_mm9bmhc2: "kickoff_date",
    date_mm9brrv1: "target_go_live",
    text_mm9b3skz: "domain",
  },
  task: {
    email_mm9b9p2: "owner_email",
    status: "status",
    date0: "due_date",
    dropdown_mm9bgy3n: "blocker_type",
  },
};

const C = MONDAY_SYNC_CONFIG;
const ENUMS = { stage: STAGES, plan_health: PLAN_HEALTH, status: ["Not started", "Working on it", "Stuck", "Done"] };
const DATE_FIELDS = new Set(["kickoff_date", "target_go_live", "due_date"]);
const ITEM_FIELDS = "id name group { id title } column_values { id text } subitems { id name column_values { id text } }";
const FIRST_PAGE = `query ($board: [ID!]) { boards(ids: $board) { groups { id title } items_page(limit: ${C.pageSize}) { cursor items { ${ITEM_FIELDS} } } } }`;
const NEXT_PAGE = `query ($cursor: String!) { next_items_page(limit: ${C.pageSize}, cursor: $cursor) { cursor items { ${ITEM_FIELDS} } } }`;

export async function monday(query, variables) {
  const token = secrets.get("MONDAY_API_TOKEN");
  if (!token) throw new SyncError("Monday.com API token is not set");
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(C.apiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: token, "API-Version": "2025-04" },
      body: JSON.stringify({ query, variables }),
    });
    const body = await res.json().catch(() => ({}));
    const code = String(body.errors?.[0]?.extensions?.code ?? body.error_code ?? "");
    if (res.status === 401 || res.status === 403 || /UNAUTHORIZED|UNAUTHENTICATED/i.test(code)) {
      throw new SyncError("Monday.com rejected the API token");
    }
    if (res.status === 429 || /RATE_LIMIT|COMPLEXITY_BUDGET|CONCURRENCY/i.test(code)) {
      if (attempt >= C.maxRetries) throw new SyncError("Monday.com rate limit: retries exhausted");
      const seconds = Number(res.headers.get("retry-after") ?? body.errors?.[0]?.extensions?.retry_in_seconds) || 5 * (attempt + 1);
      await sleep(Math.min(seconds, 30) * 1000);
      continue;
    }
    if (!res.ok || body.errors?.length || body.error_message) {
      throw new SyncError(`Monday.com request failed (${code || `HTTP ${res.status}`})`);
    }
    return body.data;
  }
}

async function fetchBoardItems() {
  const first = await monday(FIRST_PAGE, { board: [C.boardId] });
  const groups = first?.boards?.[0]?.groups ?? [];
  const page = first?.boards?.[0]?.items_page;
  if (!page) throw new SyncError("Board not found or not accessible");
  const items = [...page.items];
  let cursor = page.cursor;
  while (cursor) {
    const next = (await monday(NEXT_PAGE, { cursor })).next_items_page;
    items.push(...next.items);
    cursor = next.cursor;
  }
  return { items, groups };
}

function assertColumns(items) {
  const itemCols = new Set(items.flatMap((i) => i.column_values.map((c) => c.id)));
  const subitems = items.flatMap((i) => i.subitems ?? []);
  const taskCols = new Set(subitems.flatMap((s) => s.column_values.map((c) => c.id)));
  // Columns are read from the items themselves, so an empty board (or no subitems) has nothing to check.
  const missing = [
    ...(items.length ? Object.keys(C.account).filter((id) => !itemCols.has(id)) : []),
    ...(subitems.length ? Object.keys(C.task).filter((id) => !taskCols.has(id)) : []),
  ];
  if (missing.length) throw new SyncError(`Missing monday.com columns: ${missing.join(", ")}`);
}

function mapColumns(columnValues, map) {
  const out = {};
  for (const [col, field] of Object.entries(map)) {
    let v = columnValues.find((c) => c.id === col)?.text?.trim() || null;
    if (v && field.endsWith("email")) v = v.toLowerCase();
    if (v && DATE_FIELDS.has(field)) v = v.slice(0, 10);
    if (ENUMS[field] && !ENUMS[field].includes(v)) v = null;
    out[field] = v;
  }
  return out;
}

// Upsert tasks/groups by monday_item_id and archive records no longer on the board. Returns rows written.
async function upsertByMondayId(entity, rows) {
  const existing = await listAll(entity);
  const byMonday = new Map(existing.filter((r) => r.monday_item_id).map((r) => [r.monday_item_id, r]));
  const onBoard = new Set(rows.map((r) => r.monday_item_id));
  const creates = [];
  const updates = [];
  for (const row of rows) {
    const record = byMonday.get(row.monday_item_id);
    const patch = { ...row, is_archived: false };
    if (!record) creates.push(patch);
    else if (changed(record, patch)) updates.push({ id: record.id, ...patch });
  }
  for (const r of existing) {
    if (r.monday_item_id && !onBoard.has(r.monday_item_id) && !r.is_archived) updates.push({ id: r.id, is_archived: true });
  }
  return writeAll(entity, creates, updates);
}

const CLAIM_TTL_MS = 10 * 60 * 1000;
const CLEARED = {
  has_rollout: false, monday_item_id: null, monday_group_id: null, monday_group: null, rollout_status: null, rollout_claimed_at: null,
  // The rollout's own values come from the deleted item too, so they go with it.
  stage: null, plan_health: null, kickoff_date: null, target_go_live: null,
};

// An account whose item is no longer on the board loses all its rollout fields, so nothing points at a
// deleted item. A rollout being created right now (fresh claim) is left alone.
function offBoardPatch(r) {
  if (r.rollout_status === "creating" && Date.now() - Date.parse(r.rollout_claimed_at) < CLAIM_TTL_MS) return null;
  return changed(r, CLEARED) ? CLEARED : null;
}

export async function runMondaySync(base44) {
  return recordSyncRun(base44, "monday", async (db, stats) => {
    const { items, groups } = await fetchBoardItems();
    stats.rows_read = items.reduce((n, i) => n + 1 + (i.subitems?.length ?? 0), 0);
    assertColumns(items);

    const accounts = items.flatMap((i) => {
      const { domain, ...fields } = mapColumns(i.column_values, C.account);
      const d = normDomain(domain);
      if (!d) return [];
      const patch = { monday_item_id: i.id, monday_group_id: i.group?.id ?? null, monday_group: i.group?.title ?? null, ...fields, has_rollout: true };
      return [{ domain: d, patch, create: { account_name: i.name, in_hubspot: false } }];
    });
    const tasks = items.flatMap((i) =>
      (i.subitems ?? []).map((s) => ({ monday_item_id: s.id, title: s.name, account_monday_item_id: i.id, ...mapColumns(s.column_values, C.task) })),
    );

    stats.rows_written += await upsertAccounts(db, accounts, { markMissing: offBoardPatch });
    stats.rows_written += await upsertByMondayId(db.OnboardingTask, tasks);
    stats.rows_written += await upsertByMondayId(db.MondayGroup, groups.map((g, position) => ({ monday_item_id: g.id, title: g.title, position })));
    stats.rows_written += await copyOwnersToTasks(db);
    stats.rows_written += await computeAttention(db, base44);
  });
}