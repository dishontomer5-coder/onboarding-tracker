import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { RefreshCw } from "lucide-react";
import { base44 } from "@/api/base44Client";
import StatusBadge from "@/components/ui-kit/StatusBadge";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/constants";

const Stat = ({ label, children }) => (
  <div className="min-w-0">
    <dt className="text-xs text-muted-foreground">{label}</dt>
    <dd className="mt-0.5 font-medium tabular-nums">{children}</dd>
  </div>
);

// Compact card: latest run of one sync source plus a "sync now" button (admins only; the server checks too).
export default function SyncPanel({ title, source, runFn }) {
  const queryClient = useQueryClient();
  const runSync = useServerFn(runFn);
  const latest = useQuery({
    queryKey: ["latest-sync", source],
    queryFn: async () => (await base44.entities.SyncRun.filter({ source }, { sort: "-started_at", limit: 1 })).items[0] ?? null,
  });
  const mutation = useMutation({
    mutationFn: () => runSync(),
    onSettled: () => ["latest-sync", "admin", "dashboard", "accounts", "account", "tasks", "erp-match"].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] })),
  });
  const run = latest.data;

  return (
    <section className="card-surface min-w-0">
      <header className="flex items-center justify-between gap-3 px-4 pb-2 pt-3">
        <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
        <Button size="sm" variant="outline" onClick={() => mutation.mutate()} disabled={mutation.isPending}>
          <RefreshCw className={mutation.isPending ? "animate-spin" : ""} />
          {mutation.isPending ? "Syncing…" : "Sync now"}
        </Button>
      </header>
      {latest.isPending ? <div className="mx-4 mb-3 h-10 animate-pulse rounded bg-muted" /> : !run ? (
        <p className="px-4 pb-3 text-sm text-muted-foreground">No sync has run yet.</p>
      ) : (
        <dl className="flex flex-wrap gap-x-6 gap-y-2 px-4 pb-3 text-sm">
          <Stat label="Status"><StatusBadge value={run.status} tone={run.status === "success" ? "green" : "red"} /></Stat>
          <Stat label="Last run">{formatDateTime(run.finished_at ?? run.started_at)}</Stat>
          <Stat label="Read">{run.rows_read ?? 0}</Stat>
          <Stat label="Written">{run.rows_written ?? 0}</Stat>
        </dl>
      )}
      {run?.error && <p className="line-clamp-2 border-t border-border px-4 py-2 text-xs text-danger-foreground" title={run.error}>{run.error}</p>}
      {mutation.isError && <p className="border-t border-border px-4 py-2 text-xs text-danger-foreground">The sync couldn't be started. Please try again.</p>}
    </section>
  );
}