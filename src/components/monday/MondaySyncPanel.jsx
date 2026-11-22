import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { RefreshCw } from "lucide-react";
import { base44 } from "@/api/base44Client";
import Panel, { EmptyRow, LoadingRows } from "@/components/ui-kit/Panel";
import StatusBadge from "@/components/ui-kit/StatusBadge";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/constants";
import { runMondaySyncNow } from "@/lib/monday-fns";

export default function MondaySyncPanel() {
  const queryClient = useQueryClient();
  const runSync = useServerFn(runMondaySyncNow);
  const latest = useQuery({
    queryKey: ["latest-sync"],
    queryFn: async () => (await base44.entities.SyncRun.list({ sort: "-started_at", limit: 1 })).items[0] ?? null,
  });
  const mutation = useMutation({
    mutationFn: () => runSync(),
    onSettled: () => ["latest-sync", "admin", "dashboard", "accounts", "tasks"].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] })),
  });
  const run = latest.data;

  const action = (
    <Button size="sm" onClick={() => mutation.mutate()} disabled={mutation.isPending}>
      <RefreshCw className={`h-4 w-4 ${mutation.isPending ? "animate-spin" : ""}`} />
      {mutation.isPending ? "Syncing…" : "Sync Monday.com now"}
    </Button>
  );

  return (
    <Panel title="Monday.com sync" subtitle="Runs automatically every 15 minutes" action={action}>
      {latest.isPending ? <LoadingRows rows={1} /> : mutation.isError ? (
        <p className="px-4 py-6 text-sm text-[#991B1B]">The sync couldn't be started. Please try again.</p>
      ) : !run ? <EmptyRow>No sync has run yet.</EmptyRow> : (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 text-sm">
          <StatusBadge value={run.status} tone={run.status === "success" ? "green" : "red"} />
          <span className="text-muted-foreground">Finished {formatDateTime(run.finished_at)}</span>
          <span>Read <b className="tabular-nums">{run.rows_read ?? 0}</b></span>
          <span>Written <b className="tabular-nums">{run.rows_written ?? 0}</b></span>
          {run.error && <span className="w-full text-[#991B1B]">{run.error}</span>}
        </div>
      )}
    </Panel>
  );
}