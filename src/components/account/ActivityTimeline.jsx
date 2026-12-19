import usePhonePreview from '@/hooks/usePhonePreview';
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import Panel, { EmptyRow, LoadingRows } from "@/components/ui-kit/Panel";
import ActivityEntry from "@/components/account/ActivityEntry";
import ShowAllToggle from "@/components/admin/ShowAllToggle";
import { getAccountTimeline } from "@/lib/activity-fns";

export { RUN_TONE } from "@/components/account/ActivityEntry";

const PREVIEW = 5;

export default function ActivityTimeline({ account }) {
  const load = useServerFn(getAccountTimeline);
  const { data, isPending } = useQuery({ queryKey: ["timeline", account.id], queryFn: () => load({ data: { account_id: account.id } }) });
  const [expanded, setExpanded] = useState(false);
  const items = data ?? [];
  const { visible, more, phone } = usePhonePreview(items, account.id);
  const shown = phone ? visible : expanded ? items : items.slice(0, PREVIEW);
  return (
    <Panel title="Activity" subtitle="Calls, meetings, notes and changes, newest first">
      {isPending ? <LoadingRows /> : items.length === 0 ? <EmptyRow>No activity yet.</EmptyRow> : (
        <>
          <ul className="divide-y divide-border">{shown.map((e) => <ActivityEntry key={e.id} e={e} />)}</ul>
          {phone ? more : items.length > PREVIEW && <ShowAllToggle expanded={expanded} onToggle={() => setExpanded((v) => !v)} />}
        </>
      )}
    </Panel>
  );
}