import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { requireUserRoute } from "@/lib/auth-middleware";
import { runAgentTool } from "@/lib/agentTool.server";
import { logNoteAction } from "@/lib/accountActions.server";

const Input = z.object({ account_id: z.string().max(64), body: z.string().trim().min(1).max(5000), confirmed: z.literal(true) });

export const Route = createFileRoute("/api/agent/log-note")({
  server: {
    middleware: [requireUserRoute],
    // The assistant's notes must land in HubSpot on the company, so an account outside HubSpot is refused.
    handlers: { POST: (ctx) => runAgentTool(ctx, Input, (base44, d) => logNoteAction(base44, { ...d, require_hubspot: true })) },
  },
});