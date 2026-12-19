import AttentionReasons from '@/components/account/AttentionReasons';
import usePeopleNames from "@/hooks/usePeopleNames";
import { Link } from "@tanstack/react-router";
import Panel, { EmptyRow, LoadingRows } from "@/components/ui-kit/Panel";
import StatusBadge from "@/components/ui-kit/StatusBadge";

export default function AtRiskTable({ accounts, loading }) {
  const { nameOf } = usePeopleNames();
  return (
    <Panel title="Needs attention" subtitle="Flagged by the HubSpot, Monday.com and ERP syncs" action={<StatusBadge value={`${accounts.length} flagged`} tone="red" />}>
      {loading ? (
        <LoadingRows />
      ) : accounts.length === 0 ? (
        <EmptyRow>No accounts need attention.</EmptyRow>
      ) : (
        <>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs font-medium text-muted-foreground">
                  <th className="px-4 py-2 font-medium">Account</th>
                  <th className="px-4 py-2 font-medium">Stage</th>
                  <th className="px-4 py-2 font-medium">Plan health</th>
                  <th className="px-4 py-2 font-medium">Reason</th>
                  <th className="px-4 py-2 font-medium">CSM</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map((a) => (
                  <tr key={a.id} className="data-row border-b border-border last:border-0">
                    <td className="px-4 py-2.5 font-medium">
                      <Link to="/accounts/$accountId" params={{ accountId: a.id }} className="transition-colors hover:text-primary hover:underline">{a.account_name}</Link>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">{a.stage ?? "—"}</td>
                    <td className="px-4 py-2.5"><StatusBadge value={a.plan_health} /></td>
                    <td className="px-4 py-2.5 text-muted-foreground"><AttentionReasons account={a} /></td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">{a.csm_email ? nameOf(a.csm_email) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="divide-y divide-border md:hidden">
            {accounts.map((a) => (
              <li key={a.id}>
                <Link to="/accounts/$accountId" params={{ accountId: a.id }} className="block space-y-1.5 px-4 py-3 transition-colors hover:bg-muted active:bg-muted">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">{a.account_name}</span>
                    <StatusBadge value={a.plan_health} />
                  </div>
                  <p className="text-sm text-muted-foreground">{a.stage ?? "No rollout"}</p>
                </Link>
                <AttentionReasons account={a} className="px-4 pb-3 text-muted-foreground" />
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}