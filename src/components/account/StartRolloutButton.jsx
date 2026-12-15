import { Loader2, Rocket } from "lucide-react";
import { Button } from "@/components/ui/button";
import useAccountAction from "@/hooks/useAccountAction";
import { startRollout } from "@/lib/rollout-fns";

export default function StartRolloutButton({ account }) {
  const start = useAccountAction(startRollout, "Rollout started on Monday.com");
  return (
    <div className="card-surface flex flex-wrap items-center justify-between gap-3 p-4">
      <div>
        <p className="text-sm font-medium">No rollout on Monday.com yet</p>
        <p className="text-xs text-muted-foreground">Creates the item at Kickoff with 5 template tasks over the next 60 days.</p>
      </div>
      <Button size="sm" onClick={() => start.mutate({ id: account.id })} disabled={start.isPending || start.isSuccess}>
        {start.isPending ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Rocket className="mr-1.5 h-3.5 w-3.5" />}
        {start.isPending ? "Starting…" : "Start rollout"}
      </Button>
    </div>
  );
}