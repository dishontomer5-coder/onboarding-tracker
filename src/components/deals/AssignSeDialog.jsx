import { useState } from "react";
import { Loader2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import useAccountAction from "@/hooks/useAccountAction";
import usePeopleNames from "@/hooks/usePeopleNames";
import { updateOwners } from "@/lib/activity-fns";

// Uses the account team function, which itself refuses anyone but admins, executives and the territory lead.
export default function AssignSeDialog({ account }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const save = useAccountAction(updateOwners, "SE saved in HubSpot");
  const { nameOf, assignable } = usePeopleNames();
  const current = account.se_email?.toLowerCase();
  const options = [...new Set([...assignable, ...(current ? [current] : [])])]
    .map((e) => ({ email: e, name: nameOf(e) }))
    .sort((x, y) => x.name.localeCompare(y.name));
  const start = () => { setEmail(current ?? ""); setOpen(true); };
  const submit = (e) => {
    e.preventDefault();
    save.mutate({ id: account.id, se_email: email }, { onSuccess: (res) => !res?.error && setOpen(false) });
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
              <Label htmlFor="assign-se">SE</Label>
              <Select value={email} onValueChange={setEmail} disabled={save.isPending}>
                <SelectTrigger id="assign-se"><SelectValue placeholder="Choose an SE" /></SelectTrigger>
                <SelectContent>
                  {options.map((o) => <SelectItem key={o.email} value={o.email}>{o.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={save.isPending}>Cancel</Button>
              <Button type="submit" disabled={save.isPending || !email}>{save.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}Save to HubSpot</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}