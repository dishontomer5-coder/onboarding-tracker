import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { requireUserRoute } from "@/lib/auth-middleware";
import { runAgentTool } from "@/lib/agentTool.server";
import { accountBrief } from "@/lib/agentReads.server";

const Input = z.object({ account_id: z.string().max(64) });

export const Route = createFileRoute("/api/agent/account-brief")({
  server: {
    middleware: [requireUserRoute],
    handlers: { GET: (ctx) => runAgentTool(ctx, Input, accountBrief) },
  },
});