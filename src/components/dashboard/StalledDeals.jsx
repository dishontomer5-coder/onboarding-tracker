import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { differenceInCalendarDays, parseISO } from "date-fns";
import { formatUSD } from "@/lib/constants";
import { STALE_DAYS } from "@/lib/dealRisk";
import Panel, { EmptyRow, LoadingRows } from "@/components/ui-kit/Panel";
import StatusBadge from "@/components/ui-kit/StatusBadge";
import ShowAllToggle from "@/components/admin/ShowAllToggle";

const PREVIEW = 5;
const lastSeen = (v) => (v ? `Last activity ${differenceInCalendarDays(new Date(), parseISO(v))} days ago` : "No activity yet");

// accounts arrive oldest last activity first, so the first five are the most stalled.
export default function StalledDeals({ accounts, total, loading }) {
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? accounts : accounts.slice(0, PREVIEW);
  const badge = !loading && <StatusBadge value={`${total} ${total === 1 ? "deal" : "deals"}`} tone={total ? "amber" : "gray"} />;
  return (
    <Panel title="Stalled deals" subtitle={`Open deals with no HubSpot call, meeting or note in ${STALE_DAYS} days`} action={badge}>
      {loading ? (
        <LoadingRows />
      ) : accounts.length === 0 ? (
        <EmptyRow>Every open deal has had activity in the last {STALE_DAYS} days.</EmptyRow>
      ) : (
        <>
          <ul className="divide-y divide-border">
            {shown.map((a) => (
              <li key={a.id}>
                <Link to="/accounts/$accountId" params={{ accountId: a.id }} className="data-row flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{a.account_name}</p>
                    <p className="truncate text-xs text-muted-foreground">{a.deal_stage ?? "No stage"} · {lastSeen(a.last_activity_at)}</p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">{formatUSD(a.deal_amount)}</span>
                </Link>
              </li>
            ))}
          </ul>
          {expanded && total > accounts.length && <p className="border-t border-border px-4 py-2 text-xs text-muted-foreground">Showing the {accounts.length} quietest of {total}.</p>}
          {total > PREVIEW && <ShowAllToggle expanded={expanded} onToggle={() => setExpanded((v) => !v)} count={total} />}
        </>
      )}
    </Panel>
  );
}