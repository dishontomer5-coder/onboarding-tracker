import { Link } from "@tanstack/react-router";
import { useAuth } from "@/lib/AuthContext";
import { personLabel } from "@/lib/people";
import { formatUSD } from "@/lib/constants";
import Panel, { EmptyRow, LoadingRows } from "@/components/ui-kit/Panel";
import StatusBadge from "@/components/ui-kit/StatusBadge";

export default function BigDealsNoSe({ accounts, total, loading }) {
  const { user } = useAuth();
  const badge = !loading && <StatusBadge value={`${total} ${total === 1 ? "deal" : "deals"}`} tone={total ? "amber" : "gray"} />;
  return (
    <Panel title="Open deals over $100,000 with no SE" subtitle="Largest first" action={badge}>
      {loading ? (
        <LoadingRows />
      ) : accounts.length === 0 ? (
        <EmptyRow>Every open deal over $100,000 has an SE.</EmptyRow>
      ) : (
        <>
          <ul className="divide-y divide-border">
            {accounts.map((a) => (
              <li key={a.id}>
                <Link to="/accounts/$accountId" params={{ accountId: a.id }} className="data-row flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{a.account_name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {a.deal_stage ?? "No stage"} · AE {a.ae_email ? personLabel(a.ae_email, user) : "unassigned"}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">{formatUSD(a.deal_amount)}</span>
                </Link>
              </li>
            ))}
          </ul>
          {total > accounts.length && <p className="border-t border-border px-4 py-2 text-xs text-muted-foreground">Showing the largest {accounts.length} of {total}.</p>}
        </>
      )}
    </Panel>
  );
}