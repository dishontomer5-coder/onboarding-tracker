import { Link } from "@tanstack/react-router";
import { differenceInCalendarDays, parseISO } from "date-fns";
import Panel, { EmptyRow, LoadingRows } from "@/components/ui-kit/Panel";
import StatusBadge from "@/components/ui-kit/StatusBadge";
import { formatDate } from "@/lib/constants";

export default function PastTargetList({ accounts, loading }) {
  return (
    <Panel title="Rollouts past target go-live" subtitle="Not live yet, target date has passed">
      {loading ? (
        <LoadingRows />
      ) : accounts.length === 0 ? (
        <EmptyRow>Every rollout is within its target date.</EmptyRow>
      ) : (
        <ul className="divide-y divide-border">
          {accounts.map((a) => {
            const late = differenceInCalendarDays(new Date(), parseISO(a.target_go_live));
            return (
              <li key={a.id}>
                <Link to="/accounts/$accountId" params={{ accountId: a.id }} className="data-row flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{a.account_name}</p>
                    <p className="text-xs text-muted-foreground">{a.stage} · target {formatDate(a.target_go_live)}</p>
                  </div>
                  <StatusBadge value={`${late}d late`} tone={late > 14 ? "red" : "amber"} />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}