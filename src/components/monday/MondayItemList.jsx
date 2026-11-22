import { Link } from "@tanstack/react-router";
import StatusBadge from "@/components/ui-kit/StatusBadge";
import { formatDate } from "@/lib/constants";

export default function MondayItemList({ items }) {
  return (
    <div>
      <p className="px-4 pt-3 text-xs font-medium text-muted-foreground">Recently updated rollouts</p>
      <ul className="divide-y divide-border">
        {items.map((it) => (
          <li key={it.id}>
            <Link to="/accounts/$accountId" params={{ accountId: it.id }} className="data-row flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{it.name}</p>
                <p className="truncate text-xs text-muted-foreground">{it.stage ?? "—"}</p>
              </div>
              <span className="w-28 text-sm text-muted-foreground" title="Target go-live">{formatDate(it.target_go_live)}</span>
              <StatusBadge value={it.plan_health} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}