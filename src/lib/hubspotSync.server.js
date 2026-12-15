import { SyncError, normDomain, normEmail, recordSyncRun, sleep, text, upsertAccounts } from "@/lib/syncUtils.server";
import { computeAttention, copyOwnersToTasks } from "@/lib/sharedSteps.server";

// hubspotSync: HubSpot companies (+ their deals) -> Account, matched by domain. Never touches Monday.com fields.
const BASE = "https://api.hubapi.com";
const MAX_RETRIES = 3;
const PROPERTY_LABELS = {
  csm_email: ["CSM email"],
  ae_email: ["AE email"],
  se_email: ["SE email"],
  team: ["CS team"],
  base44_workspace_id: ["Base44 workspace ID"],
  customer_status: ["Customer status", "Account Status"],
};
const DEAL_PROPS = ["dealname", "amount", "closedate", "dealstage", "dealtype", "hs_is_closed", "hs_is_closed_won"];

async function getToken(base44) {
  try {
    return (await base44.asServiceRole.connectors.getConnection("hubspot")).accessToken;
  } catch {
    throw new SyncError("HubSpot is not connected");
  }
}

const client = (token) => async (path, body) => {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(BASE + path, {
      method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 401 || res.status === 403) throw new SyncError("HubSpot rejected the connection");
    if (res.status === 429) {
      if (attempt >= MAX_RETRIES) throw new SyncError("HubSpot rate limit: retries exhausted");
      const seconds = Number(res.headers.get("retry-after")) || 2 * (attempt + 1);
      await sleep(Math.min(seconds, 30) * 1000);
      continue;
    }
    if (!res.ok) throw new SyncError(`HubSpot request failed (HTTP ${res.status})`);
    return res.json();
  }
};

async function resolveProperties(hubspot) {
  const { results } = await hubspot("/crm/v3/properties/companies");
  const byLabel = new Map(results.map((p) => [p.label?.trim().toLowerCase(), p.name]));
  const map = {};
  const missing = [];
  for (const [field, labels] of Object.entries(PROPERTY_LABELS)) {
    const name = labels.map((l) => byLabel.get(l.toLowerCase())).find(Boolean);
    if (name) map[field] = name;
    else missing.push(labels.map((l) => `"${l}"`).join(" or "));
  }
  if (missing.length) throw new SyncError(`Missing HubSpot company properties: ${missing.join(", ")}`);
  return map;
}

async function fetchCompanies(hubspot, propMap) {
  const properties = ["name", "domain", ...Object.values(propMap)].join(",");
  const out = [];
  let after;
  do {
    const q = new URLSearchParams({ limit: "100", properties, associations: "deals" });
    if (after) q.set("after", after);
    const page = await hubspot(`/crm/v3/objects/companies?${q}`);
    out.push(...page.results);
    after = page.paging?.next?.after;
  } while (after);
  return out;
}

async function fetchDeals(hubspot, ids) {
  const deals = new Map();
  for (let i = 0; i < ids.length; i += 100) {
    const { results } = await hubspot("/crm/v3/objects/deals/batch/read", { properties: DEAL_PROPS, inputs: ids.slice(i, i + 100).map((id) => ({ id })) });
    for (const d of results) deals.set(d.id, d.properties);
  }
  return deals;
}

async function fetchStageLabels(hubspot) {
  const { results } = await hubspot("/crm/v3/pipelines/deals");
  return new Map(results.flatMap((p) => p.stages.map((s) => [s.id, s.label])));
}

const dealIdsOf = (c) => [...new Set((c.associations?.deals?.results ?? []).map((r) => r.id))];
const closeTime = (d, fallback) => (d.closedate ? Date.parse(d.closedate) : fallback);

// The open deal with the nearest close date; if none is open, the most recently closed one.
function pickDeal(deals) {
  const open = deals.filter((d) => d.hs_is_closed !== "true");
  if (open.length) return open.sort((a, b) => closeTime(a, 8.64e15) - closeTime(b, 8.64e15))[0];
  return deals.sort((a, b) => closeTime(b, -8.64e15) - closeTime(a, -8.64e15))[0] ?? null;
}

function dealFields(deal, stages) {
  const amount = Number(deal?.amount);
  return {
    deal_name: text(deal?.dealname),
    deal_amount: deal?.amount && Number.isFinite(amount) ? amount : null,
    deal_close_date: deal?.closedate ? deal.closedate.slice(0, 10) : null,
    deal_stage: deal ? stages.get(deal.dealstage) ?? text(deal.dealstage) : null,
    deal_type: text(deal?.dealtype),
    deal_is_closed: deal ? deal.hs_is_closed === "true" : null,
    deal_is_closed_won: deal ? deal.hs_is_closed_won === "true" : null,
  };
}

export async function runHubspotSync(base44) {
  return recordSyncRun(base44, "hubspot", async (db, stats) => {
    const hubspot = client(await getToken(base44));
    const propMap = await resolveProperties(hubspot);
    const companies = await fetchCompanies(hubspot, propMap);
    const [deals, stages] = await Promise.all([fetchDeals(hubspot, [...new Set(companies.flatMap(dealIdsOf))]), fetchStageLabels(hubspot)]);
    stats.rows_read = companies.length + deals.size;

    const rows = companies.flatMap((c) => {
      const p = c.properties ?? {};
      const domain = normDomain(p.domain);
      if (!domain) return [];
      const deal = pickDeal(dealIdsOf(c).map((id) => deals.get(id)).filter(Boolean));
      const patch = {
        hubspot_record_id: c.id,
        account_name: text(p.name) ?? domain,
        customer_status: text(p[propMap.customer_status]),
        team: text(p[propMap.team]),
        csm_email: normEmail(p[propMap.csm_email]),
        ae_email: normEmail(p[propMap.ae_email]),
        se_email: normEmail(p[propMap.se_email]),
        base44_workspace_id: text(p[propMap.base44_workspace_id]),
        ...dealFields(deal, stages),
        in_hubspot: true,
      };
      return [{ domain, patch, create: { has_rollout: false } }];
    });

    stats.rows_written += await upsertAccounts(db, rows, {
      stamp: { hubspot_synced_at: new Date().toISOString() },
      markMissing: (r) => (r.in_hubspot !== false ? { in_hubspot: false } : null),
    });
    stats.rows_written += await copyOwnersToTasks(db);
    stats.rows_written += await computeAttention(db);
  });
}