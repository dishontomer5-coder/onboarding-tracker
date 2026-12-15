import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import Panel, { EmptyRow, LoadingRows } from "@/components/ui-kit/Panel";
import StatusBadge from "@/components/ui-kit/StatusBadge";
import { RUN_TONE } from "@/components/account/ActivityTimeline";
import { formatDateTime } from "@/lib/constants";

// Latest runs; the read rule limits them to accounts the user can see.
export default function RunsTable() {
  const runs = useQuery({ queryKey: ["automation-runs"], queryFn: () => base44.entities.AutomationRun.list({ sort: "-created_at", limit: 50 }), refetchInterval: 30000 });
  const rules = useQuery({ queryKey: ["automation-rules"], queryFn: () => base44.entities.AutomationRule.list() });
  const names = new Map((rules.data ?? []).map((r) => [r.key, r.name]));
  const rows = runs.data?.items ?? [];

  return (
    <Panel title="Runs" subtitle="Latest 50, newest first">
      {runs.isPending ? <LoadingRows /> : rows.length === 0 ? <EmptyRow>No runs yet.</EmptyRow> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                {["When", "Rule", "Account", "Status", "Detail"].map((h) => <th key={h} className="whitespace-nowrap px-4 py-2 font-medium">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="data-row border-b border-border last:border-0">
                  <td className="whitespace-nowrap px-4 py-2.5">{formatDateTime(r.created_at)}</td>
                  <td className="px-4 py-2.5">{names.get(r.rule_key) ?? r.rule_key}</td>
                  <td className="px-4 py-2.5">
                    {r.account_id ? <Link to="/accounts/$accountId" params={{ accountId: r.account_id }} className="text-[#2563EB] hover:underline">{r.account_name ?? "Account"}</Link> : "—"}
                  </td>
                  <td className="px-4 py-2.5"><StatusBadge value={r.status} tone={RUN_TONE[r.status]} /></td>
                  <td className="px-4 py-2.5 text-muted-foreground">{r.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}