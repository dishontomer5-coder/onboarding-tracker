import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import useAccountAction from "@/hooks/useAccountAction";
import { updateRolloutDates } from "@/lib/rollout-fns";

export default function RolloutDatesForm({ account }) {
  const save = useAccountAction(updateRolloutDates, "Dates updated on Monday.com");
  const [kickoff, setKickoff] = useState(account.kickoff_date ?? "");
  const [golive, setGolive] = useState(account.target_go_live ?? "");
  useEffect(() => {
    setKickoff(account.kickoff_date ?? "");
    setGolive(account.target_go_live ?? "");
  }, [account.kickoff_date, account.target_go_live]);

  const submit = (e) => {
    e.preventDefault();
    save.mutate({ id: account.id, kickoff_date: kickoff || undefined, target_go_live: golive || undefined });
  };

  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
      <label className="space-y-1 text-xs font-medium text-muted-foreground">
        Kickoff
        <Input type="date" value={kickoff} onChange={(e) => setKickoff(e.target.value)} disabled={save.isPending} className="h-8 w-40 text-xs text-foreground" />
      </label>
      <label className="space-y-1 text-xs font-medium text-muted-foreground">
        Target go-live
        <Input type="date" value={golive} onChange={(e) => setGolive(e.target.value)} disabled={save.isPending} className="h-8 w-40 text-xs text-foreground" />
      </label>
      <Button type="submit" size="sm" variant="outline" disabled={save.isPending} className="h-8">
        {save.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
        {save.isPending ? "Saving…" : "Save dates"}
      </Button>
    </form>
  );
}