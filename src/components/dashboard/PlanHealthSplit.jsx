import Panel, { LoadingRows } from "@/components/ui-kit/Panel";
import { PLAN_HEALTH, TONE_HEX, toneOf } from "@/lib/constants";

export default function PlanHealthSplit({ rows, loading }) {
  const counts = Object.fromEntries(rows.map((r) => [r.label, r.count]));
  const total = PLAN_HEALTH.reduce((s, h) => s + (counts[h] ?? 0), 0);
  return (
    <Panel title="Plan health split">
      {loading ? (
        <LoadingRows rows={2} />
      ) : (
        <div className="space-y-4 p-4">
          <div className="flex h-3 overflow-hidden rounded-full bg-[#F1F5F9]">
            {PLAN_HEALTH.map((h) => (
              <div key={h} style={{ width: `${total ? ((counts[h] ?? 0) / total) * 100 : 0}%`, backgroundColor: TONE_HEX[toneOf(h)] }} />
            ))}
          </div>
          <dl className="grid grid-cols-3 gap-2">
            {PLAN_HEALTH.map((h) => (
              <div key={h}>
                <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: TONE_HEX[toneOf(h)] }} />
                  {h}
                </dt>
                <dd className="mt-1 text-2xl font-semibold tabular-nums">{counts[h] ?? 0}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </Panel>
  );
}