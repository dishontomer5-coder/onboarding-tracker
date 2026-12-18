import { getCaller, logChange, upstream } from "@/lib/actionCore.server";
import { leadsTerritory } from "@/lib/permissions";
import { hubspotWriter } from "@/lib/hubspot.server";
import { dealFields, resolveProperties } from "@/lib/hubspotSync.server";
import { normDomain } from "@/lib/syncUtils.server";
import { computeAttention } from "@/lib/sharedSteps.server";
import { startRolloutCore } from "@/lib/rolloutCore.server";

const DEAL_TO_COMPANY = 5; // HubSpot-defined association type: deal -> company

// Stages of the default deal pipeline, in board order, for the "new account" form.
export async function newDealStages(base44) {
  await getCaller(base44);
  const hs = await hubspotWriter(base44);
  const { results } = await hs("/crm/v3/pipelines/deals");
  const pipeline = results.find((p) => p.id === "default") ?? results[0];
  return {
    pipeline: pipeline?.id ?? null,
    stages: (pipeline?.stages ?? []).sort((a, b) => a.displayOrder - b.displayOrder).map((s) => ({ id: s.id, label: s.label })),
  };
}

// HubSpot dropdown properties store an internal value per option: send the value whose label (or value) matches.
async function optionValue(hs, propName, wanted) {
  if (!wanted) return "";
  const prop = await hs(`/crm/v3/properties/companies/${encodeURIComponent(propName)}`);
  if (!prop?.options?.length) return wanted;
  const w = wanted.trim().toLowerCase();
  const hit = prop.options.find((o) => o.label?.trim().toLowerCase() === w || o.value?.trim().toLowerCase() === w);
  return hit?.value ?? null;
}

// Creates the company (and optionally its deal) in HubSpot, then the account in the app, then optionally its
// Monday.com rollout. Admins and executives can create any account and leads any account in their territory; anyone else must be on the account team they set.
export async function createAccountAction(base44, data) {
  const user = await getCaller(base44);
  const me = user.email?.toLowerCase();
  const owners = { csm_email: data.csm_email || null, ae_email: data.ae_email || null, se_email: data.se_email || null };
  const isLeadOfTerritory = leadsTerritory(user, data.territory || user.territory);
  if (user.role !== "admin" && !isLeadOfTerritory && !Object.values(owners).includes(me)) {
    return { error: "Add yourself as the CSM, AE or SE, or you won't be able to see this account." };
  }
  const territory = data.territory || (user.role === "lead" ? user.territory : null) || null;
  const domain = normDomain(data.domain);
  if (!domain) return { error: "Enter a valid domain, for example acme.com." };

  const db = base44.asServiceRole.entities;
  if (await db.Account.count({ domain })) return { error: `An account with the domain ${domain} already exists.` };

  const res = await upstream("hubspot", async () => {
    const hs = await hubspotWriter(base44);
    const propMap = await resolveProperties(hs);
    const properties = { name: data.name, domain };
    for (const f of ["csm_email", "ae_email", "se_email"]) if (owners[f]) properties[propMap[f]] = owners[f];
    const territoryValue = territory && (await optionValue(hs, propMap.territory, territory));
    if (territoryValue) properties[propMap.territory] = territoryValue;
    const statusValue = data.customer_status && (await optionValue(hs, propMap.customer_status, data.customer_status));
    if (statusValue) properties[propMap.customer_status] = statusValue;
    const company = await hs("/crm/v3/objects/companies", { method: "POST", body: { properties } });

    let deal = null;
    let stages = new Map();
    if (data.deal) {
      const { results } = await hs("/crm/v3/pipelines/deals");
      stages = new Map(results.flatMap((p) => p.stages.map((s) => [s.id, s.label])));
      const pipeline = results.find((p) => p.stages.some((s) => s.id === data.deal.stage_id));
      if (!pipeline) throw new Error("Unknown deal stage");
      const created = await hs("/crm/v3/objects/deals", {
        method: "POST",
        body: {
          properties: {
            dealname: `${data.name} - New Business`, amount: String(data.deal.amount), dealstage: data.deal.stage_id,
            pipeline: pipeline.id, closedate: `${data.deal.close_date}T12:00:00.000Z`, dealtype: "newbusiness",
          },
          associations: [{ to: { id: String(company.id) }, types: [{ associationCategory: "HUBSPOT_DEFINED", associationTypeId: DEAL_TO_COMPANY }] }],
        },
      });
      deal = await hs(`/crm/v3/objects/deals/${created.id}?properties=dealname,amount,closedate,dealstage,dealtype,hs_is_closed,hs_is_closed_won`);
      deal = { ...deal.properties, id: deal.id };
    }
    return { companyId: String(company.id), deal, stages };
  });
  if (res.error) return { error: res.error };

  const { companyId, deal, stages } = res.value;
  const now = new Date().toISOString();
  const account = await db.Account.create({
    account_name: data.name, domain, hubspot_record_id: companyId, in_hubspot: true, has_rollout: false,
    customer_status: data.customer_status || null, territory, ...owners, ...dealFields(deal, stages), hubspot_synced_at: now,
  });
  await logChange(db, user, { account, field: "Account created", old_value: "", new_value: `${data.name} (${domain})`, target: "hubspot" });

  let warning;
  if (data.start_rollout) {
    const r = await startRolloutCore(base44, account, user);
    if (r?.error) warning = "The account was created, but its Monday.com rollout couldn't be started. Start it from the account page.";
  }
  await computeAttention(db, base44);
  return { ok: true, id: account.id, warning };
}