import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { requireUserRoute } from "@/lib/auth-middleware";
import { runAgentTool } from "@/lib/agentTool.server";
import { dealStagesAction } from "@/lib/dealActions.server";

const Input = z.object({ account_id: z.string().max(64) });

export const Route = createFileRoute("/api/agent/deal-stages")({
  server: {
    middleware: [requireUserRoute],
    handlers: { GET: (ctx) => runAgentTool(ctx, Input, (base44, d) => dealStagesAction(base44, { id: d.account_id })) },
  },
});