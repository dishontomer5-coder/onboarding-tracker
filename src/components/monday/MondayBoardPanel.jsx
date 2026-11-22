import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { RefreshCw } from "lucide-react";
import Panel, { EmptyRow, LoadingRows } from "@/components/ui-kit/Panel";
import MondayBoardStats from "@/components/monday/MondayBoardStats";
import MondayItemList from "@/components/monday/MondayItemList";
import { formatDateTime } from "@/lib/constants";
import { getMondayBoard } from "@/lib/monday-fns";

export default function MondayBoardPanel() {
  const fetchBoard = useServerFn(getMondayBoard);
  const query = useQuery({ queryKey: ["monday-board"], queryFn: () => fetchBoard() });
  const data = query.data;

  const refresh = (
    <button
      type="button"
      onClick={() => query.refetch()}
      disabled={query.isFetching}
      className="flex h-8 items-center gap-1.5 rounded-md border border-border px-2.5 text-xs font-medium text-muted-foreground hover:bg-[#F1F5F9] disabled:opacity-50"
    >
      <RefreshCw className={`h-3.5 w-3.5 ${query.isFetching ? "animate-spin" : ""}`} />
      Refresh
    </button>
  );

  const subtitle = data?.board
    ? `${data.board.name} · updated ${formatDateTime(data.fetched_at)}${data.board.truncated ? " · first 2,000 items" : ""}`
    : "Live data from the connected board";

  return (
    <Panel title="Monday.com board" subtitle={subtitle} action={refresh}>
      {query.isPending ? (
        <LoadingRows rows={4} />
      ) : query.isError ? (
        <EmptyRow>Couldn't load the board. Try refreshing.</EmptyRow>
      ) : !data.configured ? (
        <EmptyRow>No Monday.com board is connected yet. An admin can connect one from the Admin page.</EmptyRow>
      ) : data.error ? (
        <p className="px-4 py-8 text-center text-sm text-[#991B1B]">{data.error}</p>
      ) : data.metrics.total === 0 ? (
        <EmptyRow>This board has no items yet.</EmptyRow>
      ) : (
        <>
          <MondayBoardStats data={data} />
          <MondayItemList items={data.items} />
        </>
      )}
    </Panel>
  );
}