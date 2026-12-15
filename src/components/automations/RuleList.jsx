import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import Panel, { EmptyRow, LoadingRows } from "@/components/ui-kit/Panel";
import StatusBadge from "@/components/ui-kit/StatusBadge";
import { Switch } from "@/components/ui/switch";
import { setRuleEnabled } from "@/lib/automation-fns";

const ORDER = ["closed_won_start_rollout", "attention_alert", "overdue_task_digest", "monday_live_update"];

export default function RuleList({ isAdmin }) {
  const queryClient = useQueryClient();
  const toggle = useServerFn(setRuleEnabled);
  const { data, isPending } = useQuery({ queryKey: ["automation-rules"], queryFn: () => base44.entities.AutomationRule.list() });
  const mutation = useMutation({
    mutationFn: (vars) => toggle({ data: vars }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["automation-rules"] }),
    onError: () => toast.error("Couldn't change the rule."),
  });
  const rules = [...(data ?? [])].sort((a, b) => ORDER.indexOf(a.key) - ORDER.indexOf(b.key));

  return (
    <Panel title="Rules" subtitle={isAdmin ? "Turn a rule off to stop it; its runs are still recorded as skipped" : "Rules that run automatically"}>
      {isPending ? <LoadingRows rows={4} /> : rules.length === 0 ? <EmptyRow>No rules.</EmptyRow> : (
        <ul className="divide-y divide-border">
          {rules.map((r) => (
            <li key={r.id} className="flex items-start gap-4 px-4 py-3">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{r.name}</span>
                  <StatusBadge value={r.enabled ? "On" : "Off"} tone={r.enabled ? "green" : "gray"} />
                </div>
                <p className="text-sm text-muted-foreground"><span className="font-medium text-foreground">When</span> {r.trigger}</p>
                <p className="text-sm text-muted-foreground"><span className="font-medium text-foreground">If</span> {r.condition}</p>
                <p className="text-sm text-muted-foreground"><span className="font-medium text-foreground">Then</span> {r.action}</p>
              </div>
              {isAdmin && (
                <Switch checked={!!r.enabled} disabled={mutation.isPending} onCheckedChange={(enabled) => mutation.mutate({ id: r.id, enabled })} aria-label={`Turn ${r.name} ${r.enabled ? "off" : "on"}`} />
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}