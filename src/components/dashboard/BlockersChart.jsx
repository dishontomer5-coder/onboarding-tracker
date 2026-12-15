import Panel, { EmptyRow, LoadingRows } from "@/components/ui-kit/Panel";
import BarList from "@/components/dashboard/BarList";

export default function BlockersChart({ rows, loading }) {
  return (
    <Panel title="Blockers by type" subtitle="Open tasks with a blocker">
      {loading ? (
        <LoadingRows />
      ) : rows.length === 0 ? (
        <EmptyRow>No open blockers.</EmptyRow>
      ) : (
        <BarList rows={rows} color="hsl(var(--warning))" />
      )}
    </Panel>
  );
}