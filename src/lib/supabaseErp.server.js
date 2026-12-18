import { secrets } from "base44:runtime";
import { SyncError } from "@/lib/syncUtils.server";

// Read-only access to the ERP table in Supabase: GET requests on erp_accounts only, with the anon key. Never writes.
const COLUMNS = "customer_number,company_name,domain,credit_limit,open_balance,overdue_amount,oldest_overdue_due_date,credit_hold,last_payment_date,updated_at";
const PAGE = 1000;

function tableUrl() {
  const raw = secrets.get("SUPABASE_URL");
  if (!raw || !secrets.get("SUPABASE_ANON_KEY")) throw new SyncError("Supabase isn't set up (SUPABASE_URL or SUPABASE_ANON_KEY is missing)");
  try {
    // The secret may include /rest/v1; only its origin is used.
    return `${new URL(raw.trim()).origin}/rest/v1/erp_accounts`;
  } catch {
    throw new SyncError("SUPABASE_URL is not a valid URL");
  }
}

// All rows, or only rows with updated_at newer than `since` (Supabase's own timestamp, compared exactly).
// stats.api_calls counts the requests.
export async function fetchErpRows(since, stats) {
  const url = tableUrl();
  const key = secrets.get("SUPABASE_ANON_KEY");
  const rows = [];
  for (let offset = 0; ; offset += PAGE) {
    const params = new URLSearchParams({ select: COLUMNS, order: "updated_at.asc,customer_number.asc", limit: String(PAGE), offset: String(offset) });
    if (since) params.set("updated_at", `gt.${since}`);
    stats.api_calls++;
    let res;
    try {
      res = await fetch(`${url}?${params}`, { headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: "application/json" }, signal: AbortSignal.timeout(20000) });
    } catch {
      throw new SyncError("Supabase couldn't be reached. The last ERP values were kept.");
    }
    if (!res.ok) throw new SyncError(`Supabase returned an error (HTTP ${res.status}). The last ERP values were kept.`);
    const page = await res.json();
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}