import { canEditRecord } from "@/lib/permissions";
import { fail, getCaller, loadAsCaller, logChange, ownerFields, upstream } from "@/lib/actionCore.server";
import { hubspotWriter } from "@/lib/hubspot.server";
import { CONTACT_PROPS, contactFields } from "@/lib/hubspotContacts.server";
import { SyncError } from "@/lib/syncUtils.server";

// Contacts at a company: written to HubSpot first (only the approved portal), then saved from HubSpot's answer.
const CONTACT_TO_COMPANY = 279;
const ID = /^\d{1,30}$/;
const id = (v) => {
  if (!ID.test(String(v ?? ""))) throw new SyncError("Invalid HubSpot id");
  return String(v);
};
const toProps = (d) => {
  const p = {};
  if (d.first_name !== undefined) p.firstname = d.first_name;
  if (d.last_name !== undefined) p.lastname = d.last_name;
  if (d.email !== undefined) p.email = d.email;
  if (d.job_title !== undefined) p.jobtitle = d.job_title;
  if (d.phone !== undefined) p.phone = d.phone;
  return p;
};
const fullName = (c) => [c.first_name, c.last_name].filter(Boolean).join(" ") || c.email || "Contact";

async function editableAccount(base44, accountId) {
  const user = await getCaller(base44);
  const account = await loadAsCaller(base44, "Account", accountId);
  if (!canEditRecord(user, account)) fail(403, "You can't edit contacts on this account");
  if (!account.hubspot_record_id || account.in_hubspot === false) fail(400, "This account is not in HubSpot");
  return { user, account };
}

export async function addContactAction(base44, data) {
  const { user, account } = await editableAccount(base44, data.account_id);
  const res = await upstream("hubspot", async () => {
    const hs = await hubspotWriter(base44);
    const created = await hs("/crm/v3/objects/contacts", {
      method: "POST",
      body: {
        properties: toProps(data),
        associations: [{ to: { id: id(account.hubspot_record_id) }, types: [{ associationCategory: "HUBSPOT_DEFINED", associationTypeId: CONTACT_TO_COMPANY }] }],
      },
    });
    return created;
  });
  if (res.error) return { error: data.email ? "Couldn't save to HubSpot. Is that email already used by another contact? Nothing was changed." : res.error };
  const db = base44.asServiceRole.entities;
  const fields = contactFields(res.value.properties ?? {});
  const row = await db.Contact.create({
    hubspot_contact_id: String(res.value.id), account_id: account.id, company_hubspot_id: String(account.hubspot_record_id),
    ...fields, is_archived: false, ...ownerFields(account),
  });
  await logChange(db, user, { account, field: "Contact added", old_value: "", new_value: [fullName(fields), fields.job_title].filter(Boolean).join(", "), target: "hubspot" });
  return { ok: true, id: row.id };
}

export async function updateContactAction(base44, data) {
  const user = await getCaller(base44);
  const contact = await loadAsCaller(base44, "Contact", data.id);
  const { account } = await editableAccount(base44, contact.account_id);
  const props = toProps(data);
  const before = { job_title: contact.job_title ?? "", phone: contact.phone ?? "", email: contact.email ?? "" };
  const res = await upstream("hubspot", async () => {
    const hs = await hubspotWriter(base44);
    await hs(`/crm/v3/objects/contacts/${id(contact.hubspot_contact_id)}`, { method: "PATCH", body: { properties: props } });
    return hs(`/crm/v3/objects/contacts/${id(contact.hubspot_contact_id)}?properties=${CONTACT_PROPS.join(",")}`);
  });
  if (res.error) return { error: res.error };
  const db = base44.asServiceRole.entities;
  const fields = contactFields(res.value.properties ?? {});
  await db.Contact.update(contact.id, fields);
  for (const [k, label] of [["job_title", "Contact title"], ["phone", "Contact phone"], ["email", "Contact email"]]) {
    if (k in data && (before[k] || "") !== (fields[k] || "")) {
      await logChange(db, user, { account, field: `${label} · ${fullName(fields)}`, old_value: before[k], new_value: fields[k] ?? "", target: "hubspot" });
    }
  }
  return { ok: true };
}
