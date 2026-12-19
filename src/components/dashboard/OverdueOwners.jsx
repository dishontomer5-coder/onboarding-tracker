import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import usePeopleNames from "@/hooks/usePeopleNames";
import Panel, { EmptyRow, LoadingRows } from "@/components/ui-kit/Panel";
import StatusBadge from "@/components/ui-kit/StatusBadge";

export default function OverdueOwners({ rows, loading }) {
  const { nameOf } = usePeopleNames();
  return (
    <Panel title="Overdue tasks per owner" subtitle="Past due date and not done · click an owner to work their list">
      {loading ? (
        <LoadingRows />
      ) : rows.length === 0 ? (
        <EmptyRow>No overdue tasks.</EmptyRow>
      ) : (
        <ul className="max-h-80 divide-y divide-border overflow-y-auto">
          {rows.map((r) => (
            <li key={r.label}>
              <Link to="/tasks" search={{ view: "overdue", ...(r.label && r.label !== "Unassigned" ? { owner: r.label } : {}) }} className="data-row flex items-center justify-between gap-3 px-4 py-2.5">
                <span className="truncate text-sm">{nameOf(r.label)}</span>
                <span className="flex items-center gap-1"><StatusBadge value={`${r.count} overdue`} tone="red" /><ChevronRight className="h-4 w-4 text-muted-foreground" /></span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}