import { useAuth } from "@/lib/AuthContext";
import { personLabel } from "@/lib/people";
import Panel, { EmptyRow, LoadingRows } from "@/components/ui-kit/Panel";
import StatusBadge from "@/components/ui-kit/StatusBadge";

export default function OverdueOwners({ rows, loading }) {
  const { user } = useAuth();
  return (
    <Panel title="Overdue tasks per owner" subtitle="Past due date and not done">
      {loading ? (
        <LoadingRows />
      ) : rows.length === 0 ? (
        <EmptyRow>No overdue tasks.</EmptyRow>
      ) : (
        <ul className="max-h-80 divide-y divide-border overflow-y-auto">
          {rows.map((r) => (
            <li key={r.label} className="data-row flex items-center justify-between gap-3 px-4 py-2.5">
              <span className="truncate text-sm" title={r.label}>{personLabel(r.label, user)}</span>
              <StatusBadge value={`${r.count} overdue`} tone="red" />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}