import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Radio } from "lucide-react";
import { toast } from "sonner";
import Panel, { LoadingRows } from "@/components/ui-kit/Panel";
import StatusBadge from "@/components/ui-kit/StatusBadge";
import ShowAllToggle from "@/components/admin/ShowAllToggle";
import { Button } from "@/components/ui/button";
import { enableLiveUpdates, getLiveUpdatesStatus } from "@/lib/automation-fns";
import { formatDateTime } from "@/lib/constants";

const PREVIEW = 5;
const TONE = { active: "green", "not set up": "gray", unknown: "amber", "missing on Monday.com": "red" };
const EVENT = {
  change_column_value: "Column changed", change_name: "Item renamed", create_item: "Item created", item_deleted: "Item deleted",
  item_archived: "Item archived", item_restored: "Item restored", create_subitem: "Task added", change_subitem_column_value: "Task changed",
  change_subitem_name: "Task renamed", subitem_deleted: "Task deleted", subitem_archived: "Task archived",
};

export default function LiveUpdatesPanel() {
  const queryClient = useQueryClient();
  const [expanded, setExpanded] = useState(false);
  const load = useServerFn(getLiveUpdatesStatus);
  const enable = useServerFn(enableLiveUpdates);
  const status = useQuery({ queryKey: ["live-updates"], queryFn: () => load() });
  const mutation = useMutation({
    mutationFn: () => enable(),
    onSuccess: (res) => {
      if (res?.error) return toast.error(res.error);
      toast.success("Live updates are on");
      queryClient.setQueryData(["live-updates"], res);
    },
    onError: () => toast.error("Couldn't set up live updates on Monday.com."),
  });
  const s = status.data;

  const action = (
    <Button size="sm" onClick={() => mutation.mutate()} disabled={mutation.isPending || (s && !s.secret_set)}>
      <Radio className="h-4 w-4" />
      {mutation.isPending ? "Enabling…" : "Enable live updates"}
    </Button>
  );

  return (
    <Panel title="Monday.com live updates" subtitle="Board changes reach the app within seconds instead of the 15-minute sync" action={action}>
      {status.isPending ? <LoadingRows rows={2} /> : !s ? null : (<>
        <div className="space-y-2 px-4 py-3 text-sm">
          {!s.secret_set && <p className="text-danger-foreground">The webhook secret isn't set yet, so live updates can't be enabled.</p>}
          {(expanded ? s.hooks : s.hooks.slice(0, PREVIEW)).map((h) => (
            <div key={h.event} className="flex flex-wrap items-center gap-2">
              <span className="w-36 font-medium">{EVENT[h.event] ?? h.event}</span>
              <StatusBadge value={h.state} tone={TONE[h.state]} />
              {h.host && <span className="text-xs text-muted-foreground">to {h.host}</span>}
            </div>
          ))}
          <p className="text-xs text-muted-foreground">Last delivery: {formatDateTime(s.last_delivery_at)}</p>
        </div>
        {s.hooks.length > PREVIEW && <ShowAllToggle expanded={expanded} onToggle={() => setExpanded((v) => !v)} />}
      </>)}
    </Panel>
  );
}