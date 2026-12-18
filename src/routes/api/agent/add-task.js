import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { requireUserRoute } from "@/lib/auth-middleware";
import { runAgentTool } from "@/lib/agentTool.server";
import { addTaskAction } from "@/lib/accountActions.server";

const Input = z.object({
  account_id: z.string().max(64),
  title: z.string().trim().min(1).max(200),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  confirmed: z.literal(true),
});

export const Route = createFileRoute("/api/agent/add-task")({
  server: {
    middleware: [requireUserRoute],
    // Tasks the assistant creates always belong to the user who asked for them.
    handlers: { POST: (ctx) => runAgentTool(ctx, Input, (base44, d) => addTaskAction(base44, { ...d, assign_to_me: true })) },
  },
});