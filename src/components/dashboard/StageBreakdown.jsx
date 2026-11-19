import Panel, { LoadingRows } from "@/components/ui-kit/Panel";
import { STAGES } from "@/lib/constants";

export default function StageBreakdown({ rows, loading }) {
  const counts = Object.fromEntries(rows.map((r) => [r.label, r.count]));
  const total = rows.reduce((s, r) => s + r.count, 0);
  return (
    <Panel title="Rollouts by stage" subtitle={`${total} accounts across the pipeline`}>
      {loading ? (
        <LoadingRows rows={6} />
      ) : (
        <ol className="divide-y divide-border">
          {STAGES.map((stage, i) => {
            const count = counts[stage] ?? 0;
            return (
              <li key={stage} className="data-row flex items-center gap-3 px-4 py-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] font-mono text-xs font-medium text-[#2563EB]">{i + 1}</span>
                <span className="flex-1 truncate text-sm">{stage}</span>
                <div className="hidden h-1.5 w-20 rounded-full bg-[#F1F5F9] sm:block">
                  <div className="h-1.5 rounded-full bg-[#2563EB]" style={{ width: `${total ? (count / total) * 100 : 0}%` }} />
                </div>
                <span className="w-6 text-right text-sm font-semibold tabular-nums">{count}</span>
              </li>
            );
          })}
        </ol>
      )}
    </Panel>
  );
}