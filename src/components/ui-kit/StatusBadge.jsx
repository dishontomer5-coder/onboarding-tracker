import { cn } from "@/lib/utils";
import { toneOf } from "@/lib/constants";

// [badge, dot]: a soft tint for the label and a solid dot, so status reads at a glance without loud fills.
const TONE_CLASS = {
  green: ["bg-success-soft text-success-foreground", "bg-success"],
  amber: ["bg-warning-soft text-warning-foreground", "bg-warning"],
  red: ["bg-danger-soft text-danger-foreground", "bg-danger"],
  gray: ["bg-muted text-neutral-foreground", "bg-neutral"],
  blue: ["bg-info-soft text-info-foreground", "bg-primary"],
};

export default function StatusBadge({ value, tone, className }) {
  if (!value) return <span className="text-sm text-muted-foreground">—</span>;
  const [badge, dot] = TONE_CLASS[tone ?? toneOf(value)] ?? TONE_CLASS.gray;
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded px-2 py-0.5 text-xs font-medium", badge, className)}>
      <span aria-hidden className={cn("h-1.5 w-1.5 shrink-0 rounded-full", dot)} />
      {value}
    </span>
  );
}