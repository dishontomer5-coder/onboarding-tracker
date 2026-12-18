import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { requireUserRoute } from "@/lib/auth-middleware";
import { getCaller } from "@/lib/actionCore.server";
import { runAgentTool } from "@/lib/agentTool.server";
import { teamToday } from "@/lib/agentReads.server";

const Input = z.object({});

// Who the agent is talking to, from the signed-in session (app or linked WhatsApp), never from the chat.
async function whoami(base44) {
  const user = await getCaller(base44);
  return { email: user.email, name: user.full_name ?? "", role: user.role ?? "user", team: user.team ?? null, territory: user.territory ?? null, ...teamToday() };
}

export const Route = createFileRoute("/api/agent/whoami")({
  server: {
    middleware: [requireUserRoute],
    handlers: { GET: (ctx) => runAgentTool(ctx, Input, whoami) },
  },
});