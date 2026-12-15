import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { requireUserRoute } from "@/lib/auth-middleware";
import { TASK_STATUSES } from "@/lib/constants";
import { runAgentTool } from "@/lib/agentTool.server";
import { updateTaskAction } from "@/lib/taskActions.server";

const Input = z.object({
  task_id: z.string().max(64),
  status: z.enum(TASK_STATUSES).optional(),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  confirmed: z.literal(true),
}).refine((d) => d.status || d.due_date);

export const Route = createFileRoute("/api/agent/update-task")({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      POST: (ctx) => runAgentTool(ctx, Input, (base44, d) => updateTaskAction(base44, { id: d.task_id, status: d.status, due_date: d.due_date }), "I cannot find that task"),
    },
  },
});