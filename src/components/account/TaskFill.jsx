import { cn } from "@/lib/utils";

const FILL = { green: "bg-success-soft", amber: "bg-warning-soft", red: "bg-danger-soft" };

// Background fill for a task row showing how much of its time has passed. The row needs "relative isolate".
export default function TaskFill({ progress }) {
  if (!progress) return null;
  return (
    <span
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-y-0 left-0 -z-10 transition-[width,background-color] duration-700 ease-out", FILL[progress.tone])}
      style={{ width: `${progress.pct}%` }}
    />
  );
}

export function OverdueNote({ progress, prefix = "" }) {
  const n = progress?.overdueDays;
  if (!n) return null;
  return <span className="font-medium text-danger-foreground">{prefix}{n} {n === 1 ? "day" : "days"} overdue</span>;
}