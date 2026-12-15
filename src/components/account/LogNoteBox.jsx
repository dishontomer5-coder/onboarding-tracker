import { useState } from "react";
import { Loader2 } from "lucide-react";
import Panel from "@/components/ui-kit/Panel";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import useAccountAction from "@/hooks/useAccountAction";
import { logNote } from "@/lib/activity-fns";

export default function LogNoteBox({ account }) {
  const toHubspot = !!account.hubspot_record_id && account.in_hubspot !== false;
  const toMonday = !!account.has_rollout && !!account.monday_item_id;
  const targets = [toHubspot && "HubSpot", toMonday && "Monday.com"].filter(Boolean).join(" and ");
  const log = useAccountAction(logNote, `Note saved to ${targets}`);
  const [body, setBody] = useState("");
  if (!targets) return null;

  const submit = (e) => {
    e.preventDefault();
    log.mutate({ account_id: account.id, body: body.trim() }, { onSuccess: (res) => !res?.error && setBody("") });
  };

  return (
    <Panel title="Log note" subtitle={`Posted to ${targets}`}>
      <form onSubmit={submit} className="space-y-2 p-4">
        <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="What happened?" rows={3} maxLength={5000} disabled={log.isPending} />
        <Button type="submit" size="sm" disabled={log.isPending || !body.trim()}>
          {log.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
          {log.isPending ? "Saving…" : "Log note"}
        </Button>
      </form>
    </Panel>
  );
}