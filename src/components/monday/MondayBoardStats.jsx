import BarList from "@/components/dashboard/BarList";

const CELLS = [
  { key: "total", label: "Items" },
  { key: "done", label: "Done" },
  { key: "overdue", label: "Overdue", alert: true },
  { key: "groups", label: "Groups" },
];

export default function MondayBoardStats({ data }) {
  const { metrics, statuses, groups, board } = data;
  return (
    <div className="border-b border-border">
      <dl className="grid grid-cols-2 gap-px bg-border sm:grid-cols-4">
        {CELLS.map(({ key, label, alert }) => (
          <div key={key} className="bg-white px-4 py-3">
            <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
            <dd className={`mt-1 text-2xl font-semibold tabular-nums ${alert && metrics[key] ? "text-[#DC2626]" : ""}`}>{metrics[key]}</dd>
          </div>
        ))}
      </dl>
      <div className="grid border-t border-border md:grid-cols-2 md:divide-x md:divide-border">
        <div>
          <p className="px-4 pt-3 text-xs font-medium text-muted-foreground">By {board.status_column ?? "status"}</p>
          {statuses.length ? <BarList rows={statuses} /> : <p className="p-4 text-sm text-muted-foreground">No status column on this board.</p>}
        </div>
        <div>
          <p className="px-4 pt-3 text-xs font-medium text-muted-foreground">By group</p>
          <BarList rows={groups} color="#64748B" />
        </div>
      </div>
    </div>
  );
}