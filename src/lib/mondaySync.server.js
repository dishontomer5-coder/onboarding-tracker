import { secrets } from "base44:runtime";
import { PLAN_HEALTH, STAGES } from "@/lib/constants";

// mondaySync: copies one monday.com board into Account (items) and OnboardingTask (subitems).
export const MONDAY_SYNC_CONFIG = {
  apiUrl: "https://api.monday.com/v2",
  boardId: "18441069410",
  pageSize: 100,
  maxRetries: 3,
  // monday column id -> entity field (id and name are mapped separately)
  account: {
    email_mm9bzahd: "csm_email",
    dropdown_mm9b8rk3: "team",
    color_mm9bweph: "stage",
    color_mm9b712: "plan_health",
    date_mm9bmhc2: "kickoff_date",
    date_mm9brrv1: "target_go_live",
    text_mm9bhycj: "hubspot_company_id",
    text_mm9b3skz: "domain",
    text_mm9bvkd7: "base44_workspace_id",
    color_mm9byq1c: "customer_status",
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

// Messages we write ourselves; monday.com's own error text is never stored or returned.
export class SyncError extends Error {}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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
  const taskCols = new Set(items.flatMap((i) => (i.subitems ?? []).flatMap((s) => s.column_values.map((c) => c.id))));
  const missing = [
    ...Object.keys(C.account).filter((id) => !itemCols.has(id)),
    ...Object.keys(C.task).filter((id) => !taskCols.has(id)),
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

async function listAll(entity) {
  const all = [];
  let cursor;
  do {
    const page = await entity.filter({}, { limit: 500, cursor });
    all.push(...page.items);
    cursor = page.has_more ? page.next_cursor : null;
  } while (cursor);
  return all;
}

const chunks = (arr) => Array.from({ length: Math.ceil(arr.length / 500) }, (_, i) => arr.slice(i * 500, i * 500 + 500));
const changed = (record, patch) => Object.entries(patch).some(([k, v]) => (record[k] ?? null) !== (v ?? null));

// Upsert rows by monday_item_id and archive records no longer on the board. Returns rows written.
async function upsert(entity, rows, newDefaults) {
  const existing = await listAll(entity);
  const byMonday = new Map(existing.filter((r) => r.monday_item_id).map((r) => [r.monday_item_id, r]));
  const onBoard = new Set(rows.map((r) => r.monday_item_id));
  const creates = [];
  const updates = [];
  for (const row of rows) {
    const record = byMonday.get(row.monday_item_id);
    const patch = { ...row, is_archived: false };
    if (!record) creates.push({ ...patch, ...newDefaults });
    else if (changed(record, patch)) updates.push({ id: record.id, ...patch });
  }
  for (const r of existing) {
    if (r.monday_item_id && !onBoard.has(r.monday_item_id) && !r.is_archived) updates.push({ id: r.id, is_archived: true });
  }
  for (const c of chunks(creates)) await entity.bulkCreate(c);
  for (const u of chunks(updates)) await entity.bulkUpdate(u);
  return creates.length + updates.length;
}

export async function runMondaySync(base44) {
  const db = base44.asServiceRole.entities;
  const started_at = new Date().toISOString();
  let rows_read = 0;
  let rows_written = 0;
  let error = null;
  try {
    const { items, groups } = await fetchBoardItems();
    rows_read = items.reduce((n, i) => n + 1 + (i.subitems?.length ?? 0), 0);
    assertColumns(items);

    const accounts = items.map((i) => ({
      monday_item_id: i.id,
      account_name: i.name,
      monday_group_id: i.group?.id ?? null,
      monday_group: i.group?.title ?? null,
      ...mapColumns(i.column_values, C.account),
    }));
    const tasks = items.flatMap((i, idx) =>
      (i.subitems ?? []).map((s) => ({
        monday_item_id: s.id,
        title: s.name,
        account_monday_item_id: i.id,
        ...mapColumns(s.column_values, C.task),
        csm_email: accounts[idx].csm_email,
        team: accounts[idx].team,
      })),
    );

    rows_written += await upsert(db.Account, accounts, { usage_health: "No data", risk_flag: false });
    rows_written += await upsert(db.OnboardingTask, tasks, {});
    rows_written += await upsert(db.MondayGroup, groups.map((g, position) => ({ monday_item_id: g.id, title: g.title, position })), {});

    const samples = (await listAll(db.Account)).filter((a) => !a.monday_item_id);
    for (const a of samples) await db.Account.delete(a.id);
    rows_written += samples.length;
  } catch (err) {
    error = err instanceof SyncError ? err.message : "Unexpected error while saving records";
  }
  const run = await db.SyncRun.create({
    source: "monday",
    started_at,
    finished_at: new Date().toISOString(),
    status: error ? "failed" : "success",
    rows_read,
    rows_written,
    error,
  });
  return { ok: !error, run };
}