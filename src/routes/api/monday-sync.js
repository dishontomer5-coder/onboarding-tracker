import { createFileRoute } from "@tanstack/react-router";
import { requireUserRoute } from "@/lib/auth-middleware";
import { runMondaySync } from "@/lib/mondaySync.server";

// mondaySync, called by the 15-minute schedule (runs as an app admin). Everyone else is rejected.
export const Route = createFileRoute("/api/monday-sync")({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      POST: async ({ context }) => {
        if (context.user.role !== "admin") return Response.json({ error: "Forbidden" }, { status: 403 });
        const { ok, run } = await runMondaySync(context.getBase44());
        if (!ok) return Response.json({ ok: false, error: "Sync failed", sync_run_id: run.id }, { status: 500 });
        return Response.json({ ok: true, sync_run_id: run.id, rows_read: run.rows_read, rows_written: run.rows_written });
      },
    },
  },
});