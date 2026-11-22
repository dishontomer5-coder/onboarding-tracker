import BarList from "@/components/dashboard/BarList";

const CELLS = [
  { key: "rollouts", label: "Rollouts" },
  { key: "live", label: "Live" },
  { key: "pastGoLive", label: "Past go-live", alert: true },
  { key: "overdueTasks", label: "Overdue tasks", alert: true },
];

export default function MondayBoardStats({ data }) {
  const { metrics, stages, health } = data;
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
          <p className="px-4 pt-3 text-xs font-medium text-muted-foreground">By stage</p>
          <BarList rows={stages} />
        </div>
        <div>
          <p className="px-4 pt-3 text-xs font-medium text-muted-foreground">By plan health</p>
          <BarList rows={health} />
        </div>
      </div>
    </div>
  );
}