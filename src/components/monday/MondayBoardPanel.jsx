import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import Panel, { EmptyRow, LoadingRows } from "@/components/ui-kit/Panel";
import MondayBoardActions from "@/components/monday/MondayBoardActions";
import MondayBoardStats from "@/components/monday/MondayBoardStats";
import MondayItemList from "@/components/monday/MondayItemList";
import { useAuth } from "@/lib/AuthContext";
import { loadBoardSummary } from "@/lib/boardSummary";
import { formatDateTime } from "@/lib/constants";
import { getLastSyncTime, runMondaySyncNow } from "@/lib/monday-fns";

// Reads only the synced entities as the signed-in user; Monday.com is called only by the sync.
export default function MondayBoardPanel() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const fetchLastSync = useServerFn(getLastSyncTime);
  const runSync = useServerFn(runMondaySyncNow);
  const query = useQuery({ queryKey: ["dashboard", "board-summary"], queryFn: () => loadBoardSummary(base44.entities) });
  const lastSync = useQuery({ queryKey: ["latest-sync", "time"], queryFn: () => fetchLastSync() });
  const sync = useMutation({
    mutationFn: () => runSync(),
    onSuccess: (res) => { if (!res.ok) toast.error("The sync failed. Details are on the Admin page."); },
    onError: () => toast.error("The sync couldn't be started. Please try again."),
    onSettled: () => ["dashboard", "latest-sync", "admin", "accounts", "tasks"].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] })),
  });
  const data = query.data;
  const asOf = lastSync.data?.finished_at;

  return (
    <Panel
      title="Monday.com board"
      subtitle={asOf ? `Data as of ${formatDateTime(asOf)}` : lastSync.isPending ? "Checking last sync…" : lastSync.isError ? "Last sync time unavailable" : "No successful sync yet"}
      action={<MondayBoardActions isAdmin={user?.role === "admin"} onRefresh={() => sync.mutate()} refreshing={sync.isPending} />}
    >
      {query.isPending ? (
        <LoadingRows rows={4} />
      ) : query.isError ? (
        <EmptyRow>Couldn't load the board data. Try again in a moment.</EmptyRow>
      ) : data.metrics.rollouts === 0 ? (
        <EmptyRow>No rollouts to show yet.</EmptyRow>
      ) : (
        <>
          <MondayBoardStats data={data} />
          <MondayItemList items={data.items} />
        </>
      )}
    </Panel>
  );
}