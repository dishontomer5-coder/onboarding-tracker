import usePhonePreview from '@/hooks/usePhonePreview';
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
  // Totals over all runs the user can see, not just the 50 listed.
  const totals = useQuery({ queryKey: ["automation-run-totals"], queryFn: () => base44.entities.AutomationRun.aggregate({ query: {}, groupBy: "status" }), refetchInterval: 30000 });
  const names = new Map((rules.data ?? []).map((r) => [r.key, r.name]));
  const rows = runs.data?.items ?? [];
  const {phone, visible, more} = usePhonePreview(rows);
  const byStatus = new Map((totals.data?.rows ?? []).map((r) => [r.status, r.count]));
  const total = [...byStatus.values()].reduce((a, b) => a + b, 0);
  const subtitle = totals.data
    ? `${total} runs in total: ${byStatus.get("success") ?? 0} success, ${byStatus.get("skipped") ?? 0} skipped, ${byStatus.get("failed") ?? 0} failed. Latest 50 shown, newest first`
    : "Latest 50, newest first";

  return (
    <Panel title="Runs" subtitle={subtitle}>
      {runs.isPending ? <LoadingRows /> : rows.length === 0 ? <EmptyRow>No runs yet.</EmptyRow> : phone ? (
        <>
          <ul className="divide-y text-sm">{visible.map(r => <li key={r.id} className="space-y-1 p-4">
            <div className="flex items-start justify-between gap-2"><strong>{names.get(r.rule_key) ?? r.rule_key}</strong><StatusBadge value={r.status} tone={RUN_TONE[r.status]} /></div>
            <p className="text-xs text-muted-foreground">{formatDateTime(r.created_at)}</p>
            {r.account_id && <Link to="/accounts/$accountId" params={{accountId:r.account_id}} className="text-primary">{r.account_name ?? 'Account'}</Link>}
            <p>{r.detail}</p>
          </li>)}</ul>
          {more}
        </>
      ) : (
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
                  <td className="px-4 py-2.5">{names.get(r.rule_key) ?? (r.rule_key?.startsWith("custom_") ? "Deleted custom rule" : r.rule_key)}</td>
                  <td className="px-4 py-2.5">
                    {r.account_id ? <Link to="/accounts/$accountId" params={{ accountId: r.account_id }} className="text-primary hover:underline">{r.account_name ?? "Account"}</Link> : "—"}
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