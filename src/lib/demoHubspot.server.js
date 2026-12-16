import { SyncError } from "@/lib/syncUtils.server";
import { hubspotWriter } from "@/lib/hubspot.server";
import { patchDeal } from "@/lib/hubspotActions.server";
import { OWNER_FIELDS, resolveProperties } from "@/lib/hubspotSync.server";

// Demo reset on HubSpot: only the approved portal (hubspotWriter checks it). Deals and notes, and contacts: only
// contacts added after the baseline are deleted, and only title/phone/email of baseline contacts are restored.
const ID = /^\d{1,30}$/;
const id = (v) => {
  if (!ID.test(String(v ?? ""))) throw new SyncError("Invalid HubSpot id");
  return String(v);
};

const CONTACT_FIELDS = ["jobtitle", "phone", "email"];

async function companyContacts(hs, companyId) {
  const ids = [];
  let after;
  do {
    const q = new URLSearchParams({ limit: "500" });
    if (after) q.set("after", after);
    const page = await hs(`/crm/v4/objects/companies/${id(companyId)}/associations/contacts?${q}`);
    ids.push(...(page.results ?? []).map((r) => String(r.toObjectId)));
    after = page.paging?.next?.after;
  } while (after);
  if (!ids.length) return [];
  const body = { properties: ["firstname", "lastname", ...CONTACT_FIELDS], inputs: ids.map((c) => ({ id: c })) };
  const { results } = await hs("/crm/v3/objects/contacts/batch/read", { method: "POST", body });
  return results.map((c) => ({
    id: String(c.id),
    name: [c.properties?.firstname, c.properties?.lastname].filter(Boolean).join(" ") || c.properties?.email || `Contact ${c.id}`,
    ...Object.fromEntries(CONTACT_FIELDS.map((f) => [f, c.properties?.[f] || null])),
  }));
}

export function contactDiff(base, live) {
  return CONTACT_FIELDS.filter((f) => (base[f] ?? null) !== (live[f] ?? null)).map((f) => ({ field: f === "jobtitle" ? "title" : f, key: f, from: live[f], to: base[f] }));
}

export const deleteContact = (hs, contactId) => hs(`/crm/v3/objects/contacts/${id(contactId)}`, { method: "DELETE" });

export const restoreContact = (hs, base, keys) =>
  hs(`/crm/v3/objects/contacts/${id(base.id)}`, { method: "PATCH", body: { properties: Object.fromEntries(keys.map((k) => [k, base[k] ?? ""])) } });

async function noteIds(hs, companyId) {
  const ids = [];
  let after;
  do {
    const q = new URLSearchParams({ limit: "500" });
    if (after) q.set("after", after);
    const page = await hs(`/crm/v4/objects/companies/${id(companyId)}/associations/notes?${q}`);
    ids.push(...(page.results ?? []).map((r) => String(r.toObjectId)));
    after = page.paging?.next?.after;
  } while (after);
  return ids;
}

// companies: [{ company_id, name, deal_id }]. Returns each with the deal's stage/amount/close date and its note ids.
export async function hubspotSnapshot(base44, companies) {
  const hs = await hubspotWriter(base44);
  const { results } = await hs("/crm/v3/pipelines/deals");
  const labels = new Map(results.flatMap((p) => p.stages.map((s) => [s.id, s.label])));
  const dealIds = companies.map((c) => c.deal_id).filter(Boolean).map(id);
  const deals = new Map();
  for (let i = 0; i < dealIds.length; i += 100) {
    const body = { properties: ["dealstage", "amount", "closedate"], inputs: dealIds.slice(i, i + 100).map((d) => ({ id: d })) };
    for (const d of (await hs("/crm/v3/objects/deals/batch/read", { method: "POST", body })).results) deals.set(String(d.id), d.properties);
  }
  // Account team owners on each company (restored by Demo reset when changed from the app).
  const propMap = await resolveProperties(hs).catch(() => null);
  const owners = new Map();
  if (propMap) {
    const props = OWNER_FIELDS.map((f) => propMap[f]);
    for (let i = 0; i < companies.length; i += 100) {
      const body = { properties: props, inputs: companies.slice(i, i + 100).map((c) => ({ id: id(c.company_id) })) };
      for (const r of (await hs("/crm/v3/objects/companies/batch/read", { method: "POST", body })).results) {
        owners.set(String(r.id), Object.fromEntries(OWNER_FIELDS.map((f) => [f, r.properties?.[propMap[f]]?.trim().toLowerCase() || null])));
      }
    }
  }
  const out = [];
  for (const c of companies) {
    const d = c.deal_id ? deals.get(String(c.deal_id)) : null;
    out.push({
      company_id: id(c.company_id), name: c.name,
      deal_id: d ? String(c.deal_id) : null,
      deal_stage_id: d?.dealstage ?? null,
      deal_stage: d ? labels.get(d.dealstage) ?? null : null,
      amount: d?.amount || null,
      close_date: d?.closedate || null,
      note_ids: await noteIds(hs, c.company_id),
      contacts: await companyContacts(hs, c.company_id).catch(() => undefined),
      owners: owners.get(String(c.company_id)),
    });
  }
  return { hs, companies: out, propMap };
}

export function ownerDiff(base, live) {
  if (!base.owners || !live.owners) return [];
  return OWNER_FIELDS.filter((f) => (base.owners[f] ?? null) !== (live.owners[f] ?? null))
    .map((f) => ({ field: f.replace("_email", "").toUpperCase(), key: f, from: live.owners[f], to: base.owners[f] }));
}

export async function restoreOwners(hs, companyId, base, keys) {
  const propMap = await resolveProperties(hs);
  const properties = Object.fromEntries(keys.map((k) => [propMap[k], base.owners[k] ?? ""]));
  await hs(`/crm/v3/objects/companies/${id(companyId)}`, { method: "PATCH", body: { properties } });
}

// Accounts created in the app after the baseline: their HubSpot deal and company go.
export const deleteDeal = (hs, dealId) => hs(`/crm/v3/objects/deals/${id(dealId)}`, { method: "DELETE" });
export const deleteCompany = (hs, companyId) => hs(`/crm/v3/objects/companies/${id(companyId)}`, { method: "DELETE" });

export const deleteNote = (hs, noteId) => hs(`/crm/v3/objects/notes/${id(noteId)}`, { method: "DELETE" });

export const restoreDeal = (hs, base) =>
  patchDeal(hs, base.deal_id, { dealstage: base.deal_stage_id, amount: base.amount ?? "", closedate: base.close_date ?? "" });

// Which deal fields differ between live and baseline.
export function dealDiff(base, live) {
  const out = [];
  if (base.deal_stage_id !== live.deal_stage_id) out.push({ field: "deal stage", from: live.deal_stage, to: base.deal_stage });
  if ((Number(base.amount) || null) !== (Number(live.amount) || null)) out.push({ field: "amount", from: live.amount, to: base.amount });
  if ((Date.parse(base.close_date) || null) !== (Date.parse(live.close_date) || null)) out.push({ field: "close date", from: live.close_date?.slice(0, 10), to: base.close_date?.slice(0, 10) });
  return out;
}