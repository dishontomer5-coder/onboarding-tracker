import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import Panel, { EmptyRow, LoadingRows } from "@/components/ui-kit/Panel";
import StatusBadge from "@/components/ui-kit/StatusBadge";
import { getAccountTimeline } from "@/lib/activity-fns";
import { formatDateTime } from "@/lib/constants";

const TARGET = { hubspot: "HubSpot", monday: "Monday.com", both: "HubSpot + Monday.com" };
export const RUN_TONE = { success: "green", skipped: "gray", failed: "red" };

function Entry({ e }) {
  const title = e.type === "automation" ? `Automation · ${e.rule}` : e.type === "note" ? "Note" : e.type === "call" ? "Call" : e.type === "system" ? "System" : e.record ? `${e.field} · ${e.record}` : e.field;
  return (
    <li className="space-y-1 px-4 py-3">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span className="font-medium text-foreground">{title}</span>
        {e.type === "automation" ? <StatusBadge value={e.status} tone={RUN_TONE[e.status]} /> : <StatusBadge value={TARGET[e.target]} tone="gray" />}
        <span>{e.who}</span>
        <span>· {formatDateTime(e.at)}</span>
      </div>
      {e.type === "change" ? (
        <p className="text-sm"><span className="text-muted-foreground">{e.from || "—"}</span> → {e.to || "—"}</p>
      ) : (
        <p className="whitespace-pre-wrap break-words text-sm">{e.text}</p>
      )}
    </li>
  );
}

export default function ActivityTimeline({ account }) {
  const load = useServerFn(getAccountTimeline);
  const { data, isPending } = useQuery({ queryKey: ["timeline", account.id], queryFn: () => load({ data: { account_id: account.id } }) });
  const items = data ?? [];
  return (
    <Panel title="Activity" subtitle="Notes and changes, newest first">
      {isPending ? <LoadingRows /> : items.length === 0 ? <EmptyRow>No activity yet.</EmptyRow> : (
        <ul className="divide-y divide-border">{items.map((e) => <Entry key={e.id} e={e} />)}</ul>
      )}
    </Panel>
  );
}