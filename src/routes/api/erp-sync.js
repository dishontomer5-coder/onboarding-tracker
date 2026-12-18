import { createFileRoute } from "@tanstack/react-router";
import { requireUserRoute } from "@/lib/auth-middleware";
import { runErpSync } from "@/lib/erpSync.server";

// ERP sync from Supabase, called by the 5-minute schedule (runs as an app admin). Everyone else is rejected.
export const Route = createFileRoute("/api/erp-sync")({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      POST: async ({ context }) => {
        if (context.user.role !== "admin") return Response.json({ error: "Forbidden" }, { status: 403 });
        const { ok, run } = await runErpSync(context.getBase44());
        if (!ok) return Response.json({ ok: false, error: run.error, sync_run_id: run.id }, { status: 500 });
        return Response.json({ ok: true, sync_run_id: run.id, rows_read: run.rows_read, rows_written: run.rows_written, api_calls: run.api_calls });
      },
    },
  },
});