import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import Panel, { EmptyRow, LoadingRows } from "@/components/ui-kit/Panel";
import ActivityEntry from "@/components/account/ActivityEntry";
import { getAccountTimeline } from "@/lib/activity-fns";

export { RUN_TONE } from "@/components/account/ActivityEntry";

export default function ActivityTimeline({ account }) {
  const load = useServerFn(getAccountTimeline);
  const { data, isPending } = useQuery({ queryKey: ["timeline", account.id], queryFn: () => load({ data: { account_id: account.id } }) });
  const items = data ?? [];
  return (
    <Panel title="Activity" subtitle="Calls, meetings, notes and changes, newest first">
      {isPending ? <LoadingRows /> : items.length === 0 ? <EmptyRow>No activity yet.</EmptyRow> : (
        <ul className="divide-y divide-border">{items.map((e) => <ActivityEntry key={e.id} e={e} />)}</ul>
      )}
    </Panel>
  );
}