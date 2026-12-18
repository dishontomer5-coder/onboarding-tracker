import { SyncError } from "@/lib/syncUtils.server";
import { DEAL_PROPS } from "@/lib/hubspotSync.server";

const NOTE_TO_COMPANY = 190; // HubSpot-defined association type: note -> company
const id = (v) => {
  if (!/^\d{1,30}$/.test(String(v ?? ""))) throw new SyncError("Invalid HubSpot id");
  return String(v);
};

// Stage labels of every deal pipeline, in HubSpot's board order (duplicates across pipelines kept once).
export async function pipelineStageLabels(hs) {
  const { results } = await hs("/crm/v3/pipelines/deals");
  const byOrder = (a, b) => a.displayOrder - b.displayOrder;
  return [...new Set(results.sort(byOrder).flatMap((p) => p.stages.sort(byOrder).map((s) => s.label)))];
}

// Stages of the pipeline this deal is in, in board order.
export async function dealStages(hs, dealId) {
  const deal = await hs(`/crm/v3/objects/deals/${id(dealId)}?properties=pipeline`);
  const pipeline = encodeURIComponent(deal.properties.pipeline);
  const { results } = await hs(`/crm/v3/pipelines/deals/${pipeline}/stages`);
  return results.sort((a, b) => a.displayOrder - b.displayOrder).map((s) => ({ id: s.id, label: s.label }));
}

// PATCH the deal, then read it back so the app stores exactly what HubSpot holds.
export async function patchDeal(hs, dealId, properties) {
  await hs(`/crm/v3/objects/deals/${id(dealId)}`, { method: "PATCH", body: { properties } });
  const deal = await hs(`/crm/v3/objects/deals/${id(dealId)}?properties=${DEAL_PROPS.join(",")}`);
  return { ...deal.properties, id: deal.id };
}

export async function createCompanyNote(hs, companyId, html) {
  const note = await hs("/crm/v3/objects/notes", {
    method: "POST",
    body: {
      properties: { hs_note_body: html, hs_timestamp: new Date().toISOString() },
      associations: [{ to: { id: id(companyId) }, types: [{ associationCategory: "HUBSPOT_DEFINED", associationTypeId: NOTE_TO_COMPANY }] }],
    },
  });
  return String(note.id);
}