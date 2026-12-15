import { createFileRoute } from "@tanstack/react-router";
import { requireUserRoute } from "@/lib/auth-middleware";
import { runOverdueDigest } from "@/lib/overdueDigest.server";

// R3, called by the daily 08:00 schedule (runs as an app admin). Everyone else is rejected.
export const Route = createFileRoute("/api/automations/overdue-digest")({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      POST: async ({ context }) => {
        if (context.user.role !== "admin") return Response.json({ error: "Forbidden" }, { status: 403 });
        const result = await runOverdueDigest(context.getBase44());
        return Response.json({ ok: true, ...result });
      },
    },
  },
});