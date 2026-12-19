import usePhonePreview from '@/hooks/usePhonePreview';
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import Panel, { EmptyRow, LoadingRows } from "@/components/ui-kit/Panel";
import StatusBadge from "@/components/ui-kit/StatusBadge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { setRuleEnabled } from "@/lib/automation-fns";
import { deleteCustomRule, setCustomRuleEnabled } from "@/lib/rule-fns";
import RuleBuilderDialog from "@/components/automations/RuleBuilderDialog";

const ORDER = ["closed_won_start_rollout", "attention_alert", "overdue_task_digest", "monday_live_update", "hubspot_live_update"];
const rank = (r) => (r.custom ? ORDER.length : ORDER.indexOf(r.key));

export default function RuleList({ user }) {
  const isAdmin = user?.role === "admin";
  const isExec = user?.role === "executive";
  const canBuild = isAdmin || isExec || (user?.role === "lead" && !!user?.territory);
  const canManage = (r) => isAdmin || (r.custom && r.created_by === user?.email && (isExec || r.config?.conditions?.territory === user?.territory));
  const queryClient = useQueryClient();
  const toggleBuiltIn = useServerFn(setRuleEnabled);
  const toggleCustom = useServerFn(setCustomRuleEnabled);
  const remove = useServerFn(deleteCustomRule);
  const [editing, setEditing] = useState(null); // null = closed, "new", or a rule
  const [deleting, setDeleting] = useState(null);
  const { data, isPending } = useQuery({ queryKey: ["automation-rules"], queryFn: () => base44.entities.AutomationRule.list() });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["automation-rules"] });
  const toggle = useMutation({
    mutationFn: ({ rule, enabled }) => (rule.custom ? toggleCustom : toggleBuiltIn)({ data: { id: rule.id, enabled } }),
    onSuccess: refresh,
    onError: () => toast.error("Couldn't change the rule."),
  });
  const del = useMutation({
    mutationFn: (rule) => remove({ data: { id: rule.id } }),
    onSuccess: () => { toast.success("Rule deleted"); setDeleting(null); refresh(); },
    onError: () => toast.error("Couldn't delete the rule."),
  });
  const rules = [...(data ?? [])].sort((a, b) => rank(a) - rank(b) || String(a.created_date).localeCompare(String(b.created_date)));

  const {visible, more} = usePhonePreview(rules);
  const action = canBuild ? <Button size="sm" onClick={() => setEditing("new")}><Plus className="h-4 w-4" />New rule</Button> : null;
  return (
    <>
      <Panel
        title="Rules"
        subtitle={canBuild ? "When something happens, the app does the rest. Turn a rule off to stop it; its runs are still recorded." : "Rules that run automatically"}
        action={action}
      >
        {isPending ? <LoadingRows rows={4} /> : rules.length === 0 ? <EmptyRow>No rules.</EmptyRow> : (
          <ul className="divide-y divide-border">
            {visible.map((r) => (
              <li key={r.id} className="flex items-start gap-4 px-4 py-3">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{r.name}</span>
                    <StatusBadge value={r.enabled ? "On" : "Off"} tone={r.enabled ? "green" : "gray"} />
                    {r.custom && <StatusBadge value="Custom" tone="blue" />}
                  </div>
                  <p className="text-sm text-muted-foreground"><span className="font-medium text-foreground">When</span> {r.trigger}</p>
                  <p className="text-sm text-muted-foreground"><span className="font-medium text-foreground">If</span> {r.condition}</p>
                  <p className="text-sm text-muted-foreground"><span className="font-medium text-foreground">Then</span> {r.action}</p>
                </div>
                <div className="flex items-center gap-1">
                  {r.custom && canManage(r) && (
                    <>
                      <Button variant="ghost" size="icon" aria-label={`Edit ${r.name}`} onClick={() => setEditing(r)}><Pencil className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" aria-label={`Delete ${r.name}`} onClick={() => setDeleting(r)}><Trash2 className="h-4 w-4" /></Button>
                    </>
                  )}
                  {(r.custom ? canManage(r) : isAdmin) && (
                    <Switch className="ml-2" checked={!!r.enabled} disabled={toggle.isPending} onCheckedChange={(enabled) => toggle.mutate({ rule: r, enabled })} aria-label={`Turn ${r.name} ${r.enabled ? "off" : "on"}`} />
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        {more}
      </Panel>

      <RuleBuilderDialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)} rule={editing && editing !== "new" ? editing : null} user={user} />

      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{deleting?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>The rule stops running. Its past runs stay in the run history.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={del.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={del.isPending} onClick={(e) => { e.preventDefault(); del.mutate(deleting); }}>Delete rule</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}