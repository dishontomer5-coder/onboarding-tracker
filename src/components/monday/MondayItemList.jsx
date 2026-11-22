import StatusBadge from "@/components/ui-kit/StatusBadge";
import { formatDate } from "@/lib/constants";

const tone = (status) =>
  /done|complete|closed|live/i.test(status ?? "") ? "green" : /stuck|blocked/i.test(status ?? "") ? "red" : /working|progress/i.test(status ?? "") ? "amber" : "gray";

export default function MondayItemList({ items }) {
  return (
    <div>
      <p className="px-4 pt-3 text-xs font-medium text-muted-foreground">Recently updated items</p>
      <ul className="divide-y divide-border">
        {items.map((it) => (
          <li key={it.id} className="data-row flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{it.name}</p>
              <p className="truncate text-xs text-muted-foreground">{it.group ?? "—"}</p>
            </div>
            {it.date && <span className="hidden w-28 text-sm text-muted-foreground sm:block">{formatDate(it.date)}</span>}
            <StatusBadge value={it.status} tone={tone(it.status)} />
          </li>
        ))}
      </ul>
    </div>
  );
}