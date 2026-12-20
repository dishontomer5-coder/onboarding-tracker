import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useNavigate } from "@tanstack/react-router";
import { Loader2, Plus } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import useAccountAction from "@/hooks/useAccountAction";
import { createAccount, getNewDealStages } from "@/lib/account-fns";
import { useAuth } from "@/lib/AuthContext";
import { todayISO } from "@/lib/constants";
import { readsAll } from "@/lib/permissions";

const ROLES = [["csm_email", "CSM"], ["ae_email", "AE"], ["se_email", "SE"]];
const STATUSES = ["Prospect", "Current Customer"];
const selectCls = "h-10 w-full rounded-md border border-input bg-card px-3 text-sm focus-ring";

const blank = (user) => ({
  name: "", domain: "", csm_email: "", ae_email: readsAll(user) ? "" : user?.email ?? "", se_email: "",
  territory: user?.role === "lead" ? user.territory ?? "" : "", customer_status: "Prospect",
  withDeal: true, amount: "", stage_id: "", close_date: "", start_rollout: false,
});

// New account: created as a HubSpot company (with its deal), then in the app; optionally starts the Monday.com rollout.
export default function NewAccountDialog({ size = "sm" }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(() => blank(user));
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const save = useAccountAction(createAccount, "Account created in HubSpot");
  const loadStages = useServerFn(getNewDealStages);
  const stagesQ = useQuery({ queryKey: ["new-deal-stages"], enabled: open, staleTime: 600000, queryFn: () => loadStages() });
  const peopleQ = useQuery({
    queryKey: ["accounts", "people"],
    enabled: open,
    queryFn: async () => {
      const { items } = await base44.entities.Account.filter({}, { limit: 200 });
      return [...new Set(items.flatMap((a) => ROLES.map(([f]) => a[f]?.toLowerCase())).filter(Boolean))].sort();
    },
  });
  const stages = stagesQ.data?.stages ?? [];

  const start = () => { setForm(blank(user)); setOpen(true); };
  const submit = (e) => {
    e.preventDefault();
    const data = {
      name: form.name.trim(), domain: form.domain.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, ""),
      csm_email: form.csm_email.trim().toLowerCase(), ae_email: form.ae_email.trim().toLowerCase(), se_email: form.se_email.trim().toLowerCase(),
      territory: form.territory, customer_status: form.customer_status, start_rollout: form.start_rollout,
      ...(form.withDeal ? { deal: { amount: Number(form.amount), stage_id: form.stage_id || stages[0]?.id, close_date: form.close_date } } : {}),
    };
    save.mutate(data, { onSuccess: (res) => { if (res?.ok) { setOpen(false); navigate({ to: "/accounts/$accountId", params: { accountId: res.id } }); } } });
  };

  return (
    <>
      <Button size={size} onClick={start} className={size === 'icon' ? 'rounded-full' : undefined}><Plus className="h-4 w-4" /><span className={size === 'icon' ? 'sr-only' : undefined}>New account</span></Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <form onSubmit={submit}>
            <DialogHeader>
              <DialogTitle>New account</DialogTitle>
              <DialogDescription>Created as a company in HubSpot, with its deal, and shown here right away. No need to open HubSpot.</DialogDescription>
            </DialogHeader>
            <fieldset disabled={save.isPending} className="my-4 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5"><Label htmlFor="na-name">Company name</Label><Input id="na-name" required minLength={2} value={form.name} onChange={set("name")} placeholder="Acme Corp" /></div>
                <div className="space-y-1.5"><Label htmlFor="na-domain">Domain</Label><Input id="na-domain" required value={form.domain} onChange={set("domain")} placeholder="acme.com" /></div>
                <div className="space-y-1.5"><Label htmlFor="na-status">Status</Label>
                  <select id="na-status" className={selectCls} value={form.customer_status} onChange={set("customer_status")}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></div>
                <div className="space-y-1.5"><Label htmlFor="na-territory">Territory</Label>
                  <select id="na-territory" className={selectCls} value={form.territory} onChange={set("territory")} disabled={user?.role === "lead"}>
                    <option value="">No territory</option><option>East</option><option>West</option></select></div>
              </div>

              <div className="space-y-2">
                <p className="text-sm font-medium">Account team</p>
                {ROLES.map(([f, label]) => (
                  <div key={f} className="grid grid-cols-[3rem_1fr] items-center gap-3">
                    <Label htmlFor={`na-${f}`}>{label}</Label>
                    <Input id={`na-${f}`} type="email" list="na-people" value={form[f]} onChange={set(f)} placeholder="name@company.com" />
                  </div>
                ))}
                <datalist id="na-people">{(peopleQ.data ?? []).map((p) => <option key={p} value={p} />)}</datalist>
                {!readsAll(user) && <p className="text-xs text-muted-foreground">Keep yourself on the team, or you won't see the account after it's created.</p>}
              </div>

              <div className="space-y-2 rounded-md border border-border p-3">
                <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={form.withDeal} onChange={set("withDeal")} />Add a deal</label>
                {form.withDeal && (
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1.5"><Label htmlFor="na-amount">Amount ($)</Label><Input id="na-amount" type="number" min="1" step="1" required value={form.amount} onChange={set("amount")} placeholder="25000" /></div>
                    <div className="space-y-1.5"><Label htmlFor="na-stage">Stage</Label>
                      <select id="na-stage" className={selectCls} value={form.stage_id || stages[0]?.id || ""} onChange={set("stage_id")} required>
                        {stagesQ.isPending ? <option value="">Loading…</option> : stages.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                      </select></div>
                    <div className="space-y-1.5"><Label htmlFor="na-close">Close / renewal</Label><Input id="na-close" type="date" required min={todayISO()} value={form.close_date} onChange={set("close_date")} /></div>
                  </div>
                )}
              </div>

              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-0.5" checked={form.start_rollout} onChange={set("start_rollout")} />
                <span><span className="font-medium">Start the rollout on Monday.com now</span><span className="block text-xs text-muted-foreground">Creates the board item and the template tasks, assigned to the account team.</span></span>
              </label>
            </fieldset>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={save.isPending}>Cancel</Button>
              <Button type="submit" disabled={save.isPending || (form.withDeal && stagesQ.isPending)}>{save.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}Create account</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}