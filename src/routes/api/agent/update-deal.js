import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { requireUserRoute } from "@/lib/auth-middleware";
import { runAgentTool } from "@/lib/agentTool.server";
import { updateDealAction } from "@/lib/dealActions.server";

const Input = z.object({
  account_id: z.string().max(64),
  stage: z.string().max(200).optional(),
  amount: z.number().min(0).max(1e12).optional(),
  close_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  confirmed: z.literal(true),
}).refine((d) => d.stage !== undefined || d.amount !== undefined || d.close_date !== undefined);

export const Route = createFileRoute("/api/agent/update-deal")({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      POST: (ctx) => runAgentTool(ctx, Input, (base44, d) => updateDealAction(base44, { id: d.account_id, stage: d.stage, amount: d.amount, close_date: d.close_date })),
    },
  },
});