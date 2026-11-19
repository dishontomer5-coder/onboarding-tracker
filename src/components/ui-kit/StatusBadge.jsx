import { cn } from "@/lib/utils";
import { toneOf } from "@/lib/constants";

const TONE_CLASS = {
  green: "bg-[#DCFCE7] text-[#166534]",
  amber: "bg-[#FEF3C7] text-[#92400E]",
  red: "bg-[#FEE2E2] text-[#991B1B]",
  gray: "bg-[#F1F5F9] text-[#475569]",
  blue: "bg-[#DBEAFE] text-[#1E40AF]",
};

export default function StatusBadge({ value, tone, className }) {
  if (!value) return <span className="text-sm text-muted-foreground">—</span>;
  return (
    <span className={cn("inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium", TONE_CLASS[tone ?? toneOf(value)], className)}>
      {value}
    </span>
  );
}