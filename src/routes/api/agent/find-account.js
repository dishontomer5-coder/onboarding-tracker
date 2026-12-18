import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { requireUserRoute } from "@/lib/auth-middleware";
import { runAgentTool } from "@/lib/agentTool.server";
import { findAccounts } from "@/lib/agentReads.server";

const Input = z.object({ q: z.string().trim().min(2).max(100) });

export const Route = createFileRoute("/api/agent/find-account")({
  server: {
    middleware: [requireUserRoute],
    handlers: { GET: (ctx) => runAgentTool(ctx, Input, findAccounts) },
  },
});