import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { requireUserRoute } from "@/lib/auth-middleware";
import { getCaller } from "@/lib/actionCore.server";
import { runAgentTool } from "@/lib/agentTool.server";

const Input = z.object({ unread_only: z.enum(["true", "false"]).optional() });

// Only the caller's own notifications (read as the caller), without any email addresses.
async function myNotifications(base44, d) {
  const user = await getCaller(base44);
  const query = { recipient_email: user.email, ...(d.unread_only === "true" ? { read: { $ne: true } } : {}) };
  const page = await base44.entities.Notification.filter(query, { sort: "-created_at", limit: 20 });
  return { notifications: page.items.map((n) => ({ title: n.title, body: n.body, read: !!n.read, created_at: n.created_at, account_id: n.account_id })) };
}

export const Route = createFileRoute("/api/agent/my-notifications")({
  server: {
    middleware: [requireUserRoute],
    handlers: { GET: (ctx) => runAgentTool(ctx, Input, myNotifications) },
  },
});