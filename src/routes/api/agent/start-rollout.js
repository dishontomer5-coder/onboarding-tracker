import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { requireUserRoute } from "@/lib/auth-middleware";
import { runAgentTool } from "@/lib/agentTool.server";
import { startRolloutAction } from "@/lib/accountActions.server";

const Input = z.object({ account_id: z.string().max(64), confirmed: z.literal(true) });

export const Route = createFileRoute("/api/agent/start-rollout")({
  server: {
    middleware: [requireUserRoute],
    handlers: { POST: (ctx) => runAgentTool(ctx, Input, (base44, d) => startRolloutAction(base44, { id: d.account_id })) },
  },
});