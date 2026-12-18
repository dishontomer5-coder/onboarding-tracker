import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { formatUSD } from "@/lib/constants";
import { AT_RISK, riskReasons } from "@/lib/dealRisk";
import { EmptyRow, ErrorState, LoadingRows } from "@/components/ui-kit/Panel";

// At-risk open deals in one pipeline stage, largest first, each with why it's at risk.
export default function AtRiskDealsList({ stage }) {
  const q = useQuery({
    queryKey: ["at-risk-deals", stage],
    queryFn: async () => (await base44.entities.Account.filter({ ...AT_RISK, deal_stage: stage }, { sort: "-deal_amount", limit: 50 })).items,
  });
  if (q.isPending) return <LoadingRows />;
  if (q.isError) return <ErrorState title="Couldn't load these deals" onRetry={() => q.refetch()} />;
  if (q.data.length === 0) return <EmptyRow>No at-risk deals in this stage.</EmptyRow>;
  return (
    <ul className="max-h-[60vh] divide-y divide-border overflow-y-auto">
      {q.data.map((a) => (
        <li key={a.id}>
          <Link to="/accounts/$accountId" params={{ accountId: a.id }} className="data-row flex items-start justify-between gap-3 px-1 py-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{a.account_name}</p>
              <div className="mt-1 flex flex-wrap gap-1">
                {riskReasons(a).map((r) => (
                  <span key={r} className="rounded-full bg-danger-soft px-2 py-0.5 text-xs font-medium text-danger-foreground">{r}</span>
                ))}
              </div>
            </div>
            <span className="shrink-0 text-sm font-semibold tabular-nums">{formatUSD(a.deal_amount)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}