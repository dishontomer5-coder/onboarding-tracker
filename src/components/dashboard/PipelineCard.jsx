import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import Panel, { EmptyRow, LoadingRows } from "@/components/ui-kit/Panel";
import { formatUSD } from "@/lib/constants";
import { getPipelineStageOrder } from "@/lib/deal-fns";
import AtRiskChip from "@/components/dashboard/AtRiskChip";

// HubSpot's board order; stages HubSpot doesn't list (or if it can't be reached) go last, largest amount first.
function ordered(rows, labels) {
  const pos = (label) => (labels.includes(label) ? labels.indexOf(label) : Infinity);
  return [...rows].sort((a, b) => pos(a.label) - pos(b.label) || b.amount - a.amount);
}

export default function PipelineCard({ rows, loading }) {
  const loadOrder = useServerFn(getPipelineStageOrder);
  const orderQ = useQuery({ queryKey: ["pipeline-stage-order"], queryFn: () => loadOrder(), staleTime: 60 * 60 * 1000, retry: false });
  const stages = ordered(rows, orderQ.data?.labels ?? []);
  const total = rows.reduce((sum, r) => sum + r.amount, 0);
  const count = rows.reduce((sum, r) => sum + r.count, 0);
  const summary = !loading && count > 0 && (
    <div className="shrink-0 text-right">
      <p className="text-sm font-semibold tabular-nums">{formatUSD(total)}</p>
      <p className="text-xs text-muted-foreground">{count} open {count === 1 ? "deal" : "deals"}</p>
    </div>
  );

  return (
    <Panel title="Pipeline" subtitle="Open HubSpot deals by stage" action={summary}>
      {loading ? (
        <LoadingRows />
      ) : stages.length === 0 ? (
        <EmptyRow>No open deals.</EmptyRow>
      ) : (
        <ul className="divide-y divide-border">
          {stages.map((s) => (
            <li key={s.label} className="px-4 py-2.5">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="truncate font-medium" title={s.label}>{s.label}</span>
                  {s.atRisk > 0 && <AtRiskChip stage={s.label} count={s.atRisk} />}
                </span>
                <span className="shrink-0 tabular-nums">
                  <span className="text-muted-foreground">{s.count} {s.count === 1 ? "deal" : "deals"} · </span>
                  <span className="font-semibold">{formatUSD(s.amount)}</span>
                </span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary" style={{ width: `${total ? (s.amount / total) * 100 : 0}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}