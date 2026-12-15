import { AlertTriangle, Building2, CalendarX, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

const CELLS = [
  { key: "inOnboarding", label: "Accounts in onboarding", icon: Building2 },
  { key: "atRisk", label: "Need attention", icon: AlertTriangle, alert: true },
  { key: "pastTarget", label: "Go-live missed", icon: CalendarX },
  { key: "overdue", label: "Overdue tasks", icon: Clock },
];

export default function MetricStrip({ metrics, loading }) {
  return (
    <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-4 md:overflow-visible md:px-0">
      {CELLS.map(({ key, label, icon: Icon, alert }) => (
        <div
          key={key}
          className={cn(
            "card-surface min-w-[70%] snap-start p-4 sm:min-w-[45%] md:min-w-0",
            alert && "border-danger-border bg-danger-subtle"
          )}
        >
          <div className={cn("flex items-center gap-2 text-sm font-medium", alert ? "text-danger-foreground" : "text-muted-foreground")}>
            <Icon className="h-4 w-4" />
            {label}
          </div>
          <div className={cn("mt-3 text-4xl font-semibold tabular-nums tracking-tight", alert && "text-danger")}>
            {loading ? <span className="inline-block h-9 w-12 animate-pulse rounded bg-border" /> : metrics[key]}
          </div>
        </div>
      ))}
    </div>
  );
}