import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import Panel from "@/components/ui-kit/Panel";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import useAccountAction from "@/hooks/useAccountAction";
import { logNote } from "@/lib/activity-fns";
import { cn } from "@/lib/utils";

const OUTCOMES = ["Connected", "Left voicemail", "No answer", "Meeting booked"];
const fullName = (c) => [c.first_name, c.last_name].filter(Boolean).join(" ") || c.email;

// Notes and calls both land on the HubSpot company timeline and the Monday.com item's updates.
export default function LogNoteBox({ account }) {
  const toHubspot = !!account.hubspot_record_id && account.in_hubspot !== false;
  const toMonday = !!account.has_rollout && !!account.monday_item_id;
  const targets = [toHubspot && "HubSpot", toMonday && "Monday.com"].filter(Boolean).join(" and ");
  const [kind, setKind] = useState("note");
  const log = useAccountAction(logNote, `${kind === "call" ? "Call" : "Note"} saved to ${targets}`);
  const [body, setBody] = useState("");
  const [contact, setContact] = useState("");
  const [outcome, setOutcome] = useState("Connected");
  const contactsQ = useQuery({
    queryKey: ["contacts", account.id],
    enabled: kind === "call",
    queryFn: () => base44.entities.Contact.filter({ account_id: account.id, is_archived: { $ne: true } }, { sort: "first_name", limit: 50 }),
  });
  if (!targets) return null;

  const submit = (e) => {
    e.preventDefault();
    const data = { account_id: account.id, body: body.trim(), kind, ...(kind === "call" ? { outcome, ...(contact ? { contact_id: contact } : {}) } : {}) };
    log.mutate(data, { onSuccess: (res) => !res?.error && setBody("") });
  };

  return (
    <Panel
      title="Log activity"
      subtitle={`Posted to ${targets}`}
      action={
        <div className="inline-flex rounded-md border border-border p-0.5" role="tablist" aria-label="Activity type">
          {[["note", "Note"], ["call", "Call"]].map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={kind === k} onClick={() => setKind(k)}
              className={cn("h-7 rounded px-2.5 text-xs font-medium", kind === k ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
              {label}
            </button>
          ))}
        </div>
      }
    >
      <form onSubmit={submit} className="space-y-2 p-4">
        {kind === "call" && (
          <div className="grid gap-2 sm:grid-cols-2">
            <Select value={contact || "__none"} onValueChange={(v) => setContact(v === "__none" ? "" : v)}>
              <SelectTrigger className="h-9 text-sm" aria-label="Who you spoke with"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__none">Contact (optional)</SelectItem>
                {(contactsQ.data?.items ?? []).map((c) => <SelectItem key={c.id} value={c.id}>{fullName(c)}{c.job_title ? ` · ${c.job_title}` : ""}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={outcome} onValueChange={setOutcome}>
              <SelectTrigger className="h-9 text-sm" aria-label="Call outcome"><SelectValue /></SelectTrigger>
              <SelectContent>{OUTCOMES.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        )}
        <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder={kind === "call" ? "What did you discuss? Next steps?" : "What happened?"} rows={3} maxLength={5000} disabled={log.isPending} />
        <Button type="submit" size="sm" disabled={log.isPending || !body.trim()}>
          {log.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
          {log.isPending ? "Saving…" : kind === "call" ? "Log call" : "Log note"}
        </Button>
      </form>
    </Panel>
  );
}