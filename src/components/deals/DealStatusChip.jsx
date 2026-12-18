import StatusBadge from "@/components/ui-kit/StatusBadge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { DEAL_STATUSES, STATUS_TONE, dealStatus, riskReasons } from "@/lib/dealRisk";

// At risk shows its reasons on hover. Needs a TooltipProvider above it.
export default function DealStatusChip({ account }) {
  const status = dealStatus(account);
  const badge = <StatusBadge value={DEAL_STATUSES[status]} tone={STATUS_TONE[status]} />;
  if (status !== "at_risk") return badge;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex shrink-0 cursor-help">{badge}</span>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-xs">
        <span className="block font-medium">At risk because</span>
        {riskReasons(account).map((r) => <span key={r} className="block">· {r}</span>)}
      </TooltipContent>
    </Tooltip>
  );
}