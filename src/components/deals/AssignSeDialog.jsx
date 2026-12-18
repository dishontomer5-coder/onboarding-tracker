import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, UserPlus } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import useAccountAction from "@/hooks/useAccountAction";
import { updateOwners } from "@/lib/activity-fns";

// Uses the account team function, which itself refuses anyone but admins, executives and the territory lead.
export default function AssignSeDialog({ account }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const save = useAccountAction(updateOwners, "SE saved in HubSpot");
  const sesQ = useQuery({
    queryKey: ["accounts", "se-emails"],
    enabled: open,
    queryFn: async () => (await base44.entities.Account.list({ distinct: "se_email" })).items.filter(Boolean).sort(),
  });
  const start = () => { setEmail(account.se_email ?? ""); setOpen(true); };
  const submit = (e) => {
    e.preventDefault();
    save.mutate({ id: account.id, se_email: email.trim().toLowerCase() }, { onSuccess: (res) => !res?.error && setOpen(false) });
  };

  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={start}><UserPlus className="mr-1.5 h-3.5 w-3.5" />Assign SE</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <form onSubmit={submit}>
            <DialogHeader>
              <DialogTitle>Assign SE · {account.account_name}</DialogTitle>
              <DialogDescription>Saved as the SE owner on the HubSpot company. Tasks, contacts and history follow, so the new SE sees this account right away.</DialogDescription>
            </DialogHeader>
            <div className="my-4 space-y-1.5">
              <Label htmlFor="assign-se">SE email</Label>
              <Input id="assign-se" type="email" required list="known-ses" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" disabled={save.isPending} />
              <datalist id="known-ses">{(sesQ.data ?? []).map((p) => <option key={p} value={p} />)}</datalist>
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={save.isPending}>Cancel</Button>
              <Button type="submit" disabled={save.isPending || !email.trim()}>{save.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}Save to HubSpot</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}