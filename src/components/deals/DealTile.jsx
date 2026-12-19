import { differenceInCalendarDays, parseISO } from "date-fns";
import { riskReasons, dealStatus } from '@/lib/dealRisk';
import StatusBadge from "@/components/ui-kit/StatusBadge";
import DealStatusChip from "@/components/deals/DealStatusChip";
import usePeopleNames from "@/hooks/usePeopleNames";
import { formatDate, formatUSD } from "@/lib/constants";

// Shown only when HubSpot told us when the deal entered its current stage.
export function daysInStage(a) {
  if (!a.deal_stage_entered_at) return null;
  const d = differenceInCalendarDays(new Date(), parseISO(a.deal_stage_entered_at));
  return d <= 0 ? "Entered stage today" : `${d} ${d === 1 ? "day" : "days"} in stage`;
}

export default function DealTile({ account: a, onOpen }) {
  const { nameOf } = usePeopleNames();
  const days = daysInStage(a);
  return (
    <button type="button" onClick={() => onOpen(a)} className="card-surface focus-ring flex w-full flex-col gap-3 p-4 text-left hover:border-primary/50">
      <span className="flex w-full items-start justify-between gap-3">
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">{a.deal_name ?? "Untitled deal"}</span>
          <span className="block truncate text-xs text-muted-foreground">{a.account_name}</span>
        </span>
        <DealStatusChip account={a} />
      </span>
      <span className="block text-xl font-semibold tabular-nums tracking-tight">{formatUSD(a.deal_amount)}</span>
      <span className="flex flex-wrap items-center gap-2 text-xs">
        <StatusBadge value={a.deal_stage ?? "No stage"} tone="blue" />
        {days && <span className="text-muted-foreground">{days}</span>}
      </span>
      {dealStatus(a) === 'at_risk' && <span className="text-xs text-danger-foreground md:hidden">{riskReasons(a).join(' · ')}</span>}
      <span className="grid w-full grid-cols-2 gap-3 border-t border-border pt-3 text-xs">
        <span className="min-w-0">
          <span className="block text-muted-foreground">AE</span>
          <span className="block truncate font-medium">{nameOf(a.ae_email)}</span>
        </span>
        <span className="min-w-0">
          <span className="block text-muted-foreground">Last activity</span>
          <span className="block font-medium">{a.last_activity_at ? formatDate(a.last_activity_at) : "None yet"}</span>
        </span>
      </span>
    </button>
  );
}