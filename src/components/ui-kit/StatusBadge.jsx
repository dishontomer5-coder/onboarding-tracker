import { cn } from "@/lib/utils";
import { toneOf } from "@/lib/constants";

const TONE_CLASS = {
  green: "bg-success-soft text-success-foreground",
  amber: "bg-warning-soft text-warning-foreground",
  red: "bg-danger-soft text-danger-foreground",
  gray: "bg-muted text-neutral-foreground",
  blue: "bg-info-soft text-info-foreground",
};

export default function StatusBadge({ value, tone, className }) {
  if (!value) return <span className="text-sm text-muted-foreground">—</span>;
  return (
    <span className={cn("inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium", TONE_CLASS[tone ?? toneOf(value)], className)}>
      {value}
    </span>
  );
}