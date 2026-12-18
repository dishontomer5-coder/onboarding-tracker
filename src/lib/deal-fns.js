import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { dealStagesAction, updateDealAction } from "@/lib/dealActions.server";
import { requireUser } from "@/lib/auth-middleware";
import { hubspotClient } from "@/lib/hubspot.server";
import { pipelineStageLabels } from "@/lib/hubspotActions.server";

// Stage labels in HubSpot's board order, so the dashboard's Pipeline card lists stages the way HubSpot does.
export const getPipelineStageOrder = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => ({ labels: await pipelineStageLabels(await hubspotClient(context.getBase44())) }));

// Stage labels of the deal's own pipeline, for the Deal card's picker.
export const getDealStages = createServerFn({ method: "GET" })
  .validator(z.object({ id: z.string().max(64) }))
  .handler(({ data, context }) => dealStagesAction(context.getBase44(), data));

export const updateDeal = createServerFn({ method: "POST" })
  .validator(z.object({
    id: z.string().max(64),
    stage: z.string().max(200).optional(),
    amount: z.number().min(0).max(1e12).optional(),
    close_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  }))
  .handler(({ data, context }) => updateDealAction(context.getBase44(), data));