import { Link } from "@tanstack/react-router";
import { AlertTriangle, Building2, CalendarX, ChevronRight, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

const CELLS = [
  { key: "inOnboarding", label: "Accounts in onboarding", icon: Building2, view: "onboarding" },
  { key: "atRisk", label: "Need attention", icon: AlertTriangle, alert: true, view: "attention" },
  { key: "pastTarget", label: "Go-live missed", icon: CalendarX, view: "golive" },
  { key: "overdue", label: "Overdue tasks", icon: Clock, view: "overdue" },
];

export default function MetricStrip({ metrics, loading }) {
  return (
    <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-4 md:overflow-visible md:px-0">
      {CELLS.map(({ key, label, icon: Icon, alert, view }) => (
        <Link
          key={key}
          to="/accounts"
          search={{ view }}
          aria-label={`${label}: ${loading ? "loading" : metrics[key]}. Show the list`}
          className={cn(
            "card-surface group relative block min-w-[70%] snap-start p-4 transition-all hover:-translate-y-px hover:border-primary/40 hover:shadow-pop sm:min-w-[45%] md:min-w-0",
            alert && "border-danger-border bg-danger-subtle hover:border-danger"
          )}
        >
          <ChevronRight aria-hidden className="absolute right-3 top-4 h-4 w-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
          <div className={cn("flex items-center gap-2 text-sm font-medium", alert ? "text-danger-foreground" : "text-muted-foreground")}>
            <Icon className="h-4 w-4" />
            {label}
          </div>
          <div className={cn("mt-3 text-4xl font-semibold tabular-nums tracking-tight", alert && "text-danger")}>
            {loading ? <span className="inline-block h-9 w-12 animate-pulse rounded bg-border" /> : metrics[key]}
          </div>
          <div className="mt-1 text-xs font-medium text-muted-foreground group-hover:text-primary">View list</div>
        </Link>
      ))}
    </div>
  );
}