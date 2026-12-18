import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import RuleActionEditor from "@/components/automations/RuleActionEditor";
import { getNewDealStages } from "@/lib/account-fns";
import { createCustomRule, updateCustomRule } from "@/lib/rule-fns";
import { ACCOUNT_FIELDS, TASK_STATUSES, TRIGGER_OPTIONS } from "@/lib/ruleOptions";

const selectCls = "h-10 w-full rounded-md border border-input bg-card px-3 text-sm focus-ring";
const newAction = (type) =>
  type === "monday_task" ? { type, role: "csm", title: "", due_days: 3 }
  : type === "hubspot_note" ? { type, message: "" }
  : { type, roles: ["csm"], title: "", message: "" };

const blank = () => ({
  name: "",
  trigger: { type: "account_field", field: "plan_health", to: "Off track" },
  conditions: { territory: "", customer_status: "", min_amount: "", renewal_within_days: "" },
  actions: [newAction("notify")],
});
const fromRule = (r) => ({
  name: r.name,
  trigger: { type: r.config.trigger.type, field: r.config.trigger.field ?? "plan_health", to: r.config.trigger.to ?? "" },
  conditions: { territory: "", customer_status: "", ...r.config.conditions, min_amount: r.config.conditions?.min_amount ?? "", renewal_within_days: r.config.conditions?.renewal_within_days ?? "" },
  actions: r.config.actions,
});

// When / If / Then form for a custom automation rule. `rule` set = edit that rule.
export default function RuleBuilderDialog({ open, onOpenChange, rule, user }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(blank);
  const [loadedFor, setLoadedFor] = useState(null);
  const key = rule?.id ?? "new";
  if (open && loadedFor !== key) { setForm(rule ? fromRule(rule) : blank()); setLoadedFor(key); }
  if (!open && loadedFor !== null) setLoadedFor(null);

  const create = useServerFn(createCustomRule);
  const update = useServerFn(updateCustomRule);
  const loadStages = useServerFn(getNewDealStages);
  const stagesQ = useQuery({ queryKey: ["new-deal-stages"], enabled: open, staleTime: 600000, queryFn: () => loadStages() });
  const dealStages = (stagesQ.data?.stages ?? []).map((s) => s.label);

  const save = useMutation({
    mutationFn: (data) => (rule ? update({ data: { id: rule.id, rule: data } }) : create({ data })),
    onSuccess: (res) => {
      if (res?.error) return toast.error(res.error);
      toast.success(rule ? "Rule saved" : "Rule created. It runs on changes from now on.");
      queryClient.invalidateQueries({ queryKey: ["automation-rules"] });
      onOpenChange(false);
    },
    onError: (e) => toast.error(e?.message?.includes("leads") || e?.message?.includes("own territory") ? e.message : "Couldn't save the rule. Check the fields and try again."),
  });

  const t = form.trigger;
  const setTrigger = (patch) => setForm({ ...form, trigger: { ...t, ...patch } });
  const setCond = (k) => (e) => setForm({ ...form, conditions: { ...form.conditions, [k]: e.target.value } });
  const setAction = (i, patch) => setForm({ ...form, actions: form.actions.map((a, j) => (j === i ? { ...a, ...patch } : a)) });
  const toValues = t.type === "task_status" ? TASK_STATUSES : t.type === "account_field" ? ACCOUNT_FIELDS[t.field]?.values ?? dealStages : null;

  const submit = (e) => {
    e.preventDefault();
    const c = form.conditions;
    save.mutate({
      name: form.name.trim(),
      trigger: { type: t.type, ...(t.type === "account_field" ? { field: t.field } : {}), to: ["account_field", "task_status"].includes(t.type) ? t.to : "" },
      conditions: {
        territory: c.territory, customer_status: c.customer_status,
        ...(c.min_amount !== "" ? { min_amount: Number(c.min_amount) } : {}),
        ...(c.renewal_within_days !== "" ? { renewal_within_days: Number(c.renewal_within_days) } : {}),
      },
      actions: form.actions.map((a) => (a.type === "monday_task" ? { ...a, due_days: Number(a.due_days) } : a)),
    });
  };
  const isLead = user?.role === "lead";
  const rolesMissing = form.actions.some((a) => (a.type === "notify" || a.type === "email") && !a.roles.length);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <form onSubmit={submit} onKeyDown={(e) => { if (e.key === "Enter" && e.target.tagName !== "TEXTAREA" && e.target.type !== "submit") e.preventDefault(); }}>
          <DialogHeader>
            <DialogTitle>{rule ? "Edit rule" : "New rule"}</DialogTitle>
            <DialogDescription>
              Runs on every change, whether it was made here, on Monday.com or in HubSpot. It fires once per change, starting now.
            </DialogDescription>
          </DialogHeader>
          <fieldset disabled={save.isPending} className="my-4 space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="rb-name">Rule name</Label>
              <Input id="rb-name" required minLength={3} maxLength={80} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Off-track rollout → SE task" />
            </div>

            <section className="space-y-2 rounded-md border border-border p-3">
              <p className="text-sm font-semibold">When</p>
              <select aria-label="Trigger" className={selectCls} value={t.type} onChange={(e) => setTrigger({ type: e.target.value, to: "" })}>
                {TRIGGER_OPTIONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
              {t.type === "account_field" && (
                <select aria-label="Field" className={selectCls} value={t.field} onChange={(e) => setTrigger({ field: e.target.value, to: "" })}>
                  {Object.entries(ACCOUNT_FIELDS).map(([k, f]) => <option key={k} value={k}>{f.label}</option>)}
                </select>
              )}
              {toValues && (
                <select aria-label="Changes to" className={selectCls} value={t.to} onChange={(e) => setTrigger({ to: e.target.value })}>
                  <option value="">changes to any value</option>
                  {toValues.map((v) => <option key={v} value={v}>changes to {v}</option>)}
                </select>
              )}
            </section>

            <section className="space-y-2 rounded-md border border-border p-3">
              <p className="text-sm font-semibold">If <span className="font-normal text-muted-foreground">(optional, all must be true)</span></p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5"><Label htmlFor="rb-territory">Territory</Label>
                  <select id="rb-territory" className={selectCls} value={isLead ? user.territory : form.conditions.territory} onChange={setCond("territory")} disabled={isLead}>
                    <option value="">Any territory</option><option>East</option><option>West</option></select></div>
                <div className="space-y-1.5"><Label htmlFor="rb-status">Customer status</Label>
                  <select id="rb-status" className={selectCls} value={form.conditions.customer_status} onChange={setCond("customer_status")}>
                    <option value="">Any status</option><option>Prospect</option><option>Current Customer</option></select></div>
                <div className="space-y-1.5"><Label htmlFor="rb-amount">Deal at least ($)</Label>
                  <Input id="rb-amount" type="number" min="0" step="1" value={form.conditions.min_amount} onChange={setCond("min_amount")} placeholder="Any amount" /></div>
                <div className="space-y-1.5"><Label htmlFor="rb-renewal">Renewal within (days)</Label>
                  <Input id="rb-renewal" type="number" min="1" max="730" step="1" value={form.conditions.renewal_within_days} onChange={setCond("renewal_within_days")} placeholder="Any time" /></div>
              </div>
              {isLead && <p className="text-xs text-muted-foreground">As a lead, your rules apply to the {user.territory} territory only.</p>}
            </section>

            <section className="space-y-3 rounded-md border border-border p-3">
              <p className="text-sm font-semibold">Then</p>
              {form.actions.map((a, i) => (
                <RuleActionEditor
                  key={i}
                  action={a}
                  onChange={(patch) => setAction(i, patch)}
                  onType={(type) => setForm({ ...form, actions: form.actions.map((x, j) => (j === i ? newAction(type) : x)) })}
                  onRemove={form.actions.length > 1 ? () => setForm({ ...form, actions: form.actions.filter((_, j) => j !== i) }) : null}
                />
              ))}
              {form.actions.length < 4 && (
                <Button type="button" variant="outline" size="sm" onClick={() => setForm({ ...form, actions: [...form.actions, newAction("notify")] })}>Add another action</Button>
              )}
            </section>
          </fieldset>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={save.isPending}>Cancel</Button>
            <Button type="submit" disabled={save.isPending || rolesMissing}>{save.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}{rule ? "Save rule" : "Create rule"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}