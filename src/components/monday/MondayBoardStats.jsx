import { Link } from "@tanstack/react-router";
import BarList from "@/components/dashboard/BarList";

const CELLS = [
  { key: "rollouts", label: "Rollouts", view: "rollouts" },
  { key: "live", label: "Live", view: "live" },
  { key: "pastGoLive", label: "Past go-live", alert: true, view: "golive" },
  { key: "overdueTasks", label: "Overdue tasks", alert: true, view: "overdue" },
];

export default function MondayBoardStats({ data }) {
  const { metrics, stages, health } = data;
  return (
    <div className="border-b border-border">
      <div className="grid grid-cols-2 gap-px bg-border sm:grid-cols-4">
        {CELLS.map(({ key, label, alert, view }) => (
          <Link key={key} to="/accounts" search={{ view }} className="group block bg-card px-4 py-3 transition-colors hover:bg-muted">
            <p className="text-xs font-medium text-muted-foreground group-hover:text-primary">{label}</p>
            <p className={`mt-1 text-2xl font-semibold tabular-nums ${alert && metrics[key] ? "text-danger" : ""}`}>{metrics[key]}</p>
          </Link>
        ))}
      </div>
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