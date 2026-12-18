import { changed, listAll, text, writeAll } from "@/lib/syncUtils.server";

// Contacts: HubSpot contacts associated with each company -> Contact rows, linked to the Account by company id.
// Read-only mirror; the app writes contacts to HubSpot first and saves HubSpot's answer (see contactActions.server.js).
export const CONTACT_PROPS = ["firstname", "lastname", "email", "jobtitle", "phone"];

// [{ contact_id, company_id }] for every contact associated with these companies.
export async function fetchContactLinks(hubspot, companyIds) {
  const links = [];
  for (let i = 0; i < companyIds.length; i += 100) {
    const body = { inputs: companyIds.slice(i, i + 100).map((id) => ({ id })) };
    const { results } = await hubspot("/crm/v4/associations/companies/contacts/batch/read", { method: "POST", body });
    for (const r of results ?? []) for (const to of r.to ?? []) links.push({ contact_id: String(to.toObjectId), company_id: String(r.from?.id) });
  }
  return links;
}

export async function fetchContacts(hubspot, ids) {
  const out = new Map();
  for (let i = 0; i < ids.length; i += 100) {
    const body = { properties: CONTACT_PROPS, inputs: ids.slice(i, i + 100).map((id) => ({ id })) };
    const { results } = await hubspot("/crm/v3/objects/contacts/batch/read", { method: "POST", body });
    for (const c of results) out.set(String(c.id), c.properties ?? {});
  }
  return out;
}

export const contactFields = (p) => ({
  first_name: text(p.firstname),
  last_name: text(p.lastname),
  email: text(p.email)?.toLowerCase() ?? null,
  job_title: text(p.jobtitle),
  phone: text(p.phone),
});

const owners = (a) => ({ csm_email: a.csm_email ?? null, ae_email: a.ae_email ?? null, se_email: a.se_email ?? null, territory: a.territory ?? null });

// links: [{ contact_id, company_id }]. Upserts by hubspot_contact_id; contacts no longer linked are archived.
export async function upsertContacts(db, links, props) {
  const accounts = await listAll(db.Account);
  const byCompany = new Map(accounts.filter((a) => a.hubspot_record_id).map((a) => [String(a.hubspot_record_id), a]));
  const existing = new Map((await listAll(db.Contact)).map((c) => [String(c.hubspot_contact_id), c]));
  const creates = [];
  const updates = [];
  const seen = new Set();
  for (const { contact_id, company_id } of links) {
    const account = byCompany.get(String(company_id));
    const p = props.get(contact_id);
    if (!account || !p || seen.has(contact_id)) continue;
    seen.add(contact_id);
    const patch = { account_id: account.id, company_hubspot_id: String(company_id), ...contactFields(p), ...owners(account), is_archived: false };
    const row = existing.get(contact_id);
    if (!row) creates.push({ hubspot_contact_id: contact_id, ...patch });
    else if (changed(row, patch)) updates.push({ id: row.id, ...patch });
  }
  for (const [id, row] of existing) if (!seen.has(id) && !row.is_archived) updates.push({ id: row.id, is_archived: true });
  return writeAll(db.Contact, creates, updates);
}