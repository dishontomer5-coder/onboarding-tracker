import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Pencil } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import useAccountAction from "@/hooks/useAccountAction";
import { updateOwners } from "@/lib/activity-fns";

const ROLES = [["csm_email", "CSM"], ["ae_email", "AE"], ["se_email", "SE"]];

// Admins and team leads reassign the account team; saved to HubSpot, access follows immediately.
export default function AccountTeamDialog({ account, showLabel }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({});
  const save = useAccountAction(updateOwners, "Account team updated in HubSpot");
  const peopleQ = useQuery({
    queryKey: ["accounts", "people"],
    enabled: open,
    queryFn: async () => {
      const { items } = await base44.entities.Account.filter({}, { limit: 200 });
      return [...new Set(items.flatMap((a) => ROLES.map(([f]) => a[f]?.toLowerCase())).filter(Boolean))].sort();
    },
  });
  const start = () => { setForm(Object.fromEntries(ROLES.map(([f]) => [f, account[f] ?? ""]))); setOpen(true); };
  const submit = (e) => {
    e.preventDefault();
    const data = { id: account.id, ...Object.fromEntries(ROLES.map(([f]) => [f, form[f].trim().toLowerCase()])) };
    save.mutate(data, { onSuccess: (res) => !res?.error && setOpen(false) });
  };

  return (
    <>
      <button type="button" onClick={start} className={showLabel ? 'rounded-md border px-3 font-medium' : 'rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground'} aria-label="Change account team">
        <Pencil className="h-3.5 w-3.5" />{showLabel && 'Reassign team'}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <form onSubmit={submit}>
            <DialogHeader>
              <DialogTitle>Account team · {account.account_name}</DialogTitle>
              <DialogDescription>Saved to the HubSpot company. Tasks, contacts and history move with the account, so the new owner sees it right away and the old one no longer does.</DialogDescription>
            </DialogHeader>
            <div className="my-4 space-y-3">
              {ROLES.map(([f, label]) => (
                <div key={f} className="grid grid-cols-[3rem_1fr] items-center gap-3">
                  <Label htmlFor={`owner-${f}`}>{label}</Label>
                  <Input id={`owner-${f}`} type="email" list="known-people" value={form[f] ?? ""} onChange={(e) => setForm({ ...form, [f]: e.target.value })} placeholder="name@company.com" disabled={save.isPending} />
                </div>
              ))}
              <datalist id="known-people">{(peopleQ.data ?? []).map((p) => <option key={p} value={p} />)}</datalist>
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={save.isPending}>Cancel</Button>
              <Button type="submit" disabled={save.isPending}>{save.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}Save to HubSpot</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}