import PhoneList from '@/components/mobile/PhoneList';
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import Panel from "@/components/ui-kit/Panel";
import { formatDate, formatDateTime } from "@/lib/constants";
import { cn } from "@/lib/utils";

const yesNo = (v) => (v == null ? "—" : v ? "Yes" : "No");

function Rows({ fields }) {
  return (
    <dl className="divide-y divide-border">
      {fields.map(([label, value]) => (
        <div key={label} className="flex items-center justify-between gap-4 px-4 py-2.5 text-sm">
          <dt className="shrink-0 text-muted-foreground">{label}</dt>
          <dd className="min-w-0 break-words text-right">{value ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

// Facts not already shown in the summary, badges or deal card. Record ids are for admins and executives, folded away.
export default function AccountFields({ account: a, showTechnical }) {
  const [open, setOpen] = useState(false);
  const fields = [
    ["Domain", a.domain],
    ["Customer status", a.customer_status],
    ["Territory", a.territory],
    ["Deal", a.deal_name],
    ["Deal type", a.deal_type],
    ["Monday.com group", a.has_rollout ? a.monday_group : "No rollout"],
    ["Kickoff", a.has_rollout ? formatDate(a.kickoff_date) : "—"],
    ["Last activity", a.last_activity_at ? formatDateTime(a.last_activity_at) : "—"],
  ];
  const technical = [
    ["In HubSpot", yesNo(a.in_hubspot)],
    ["HubSpot record", <span className="mono-id">{a.hubspot_record_id ?? "—"}</span>],
    ["Monday.com item", <span className="mono-id">{a.monday_item_id ?? "—"}</span>],
    ["Base44 workspace", <span className="mono-id">{a.base44_workspace_id ?? "—"}</span>],
    ["Last HubSpot sync", formatDateTime(a.hubspot_synced_at)],
  ];
  return (
    <Panel title="Details">
      <PhoneList items={fields}>{visible => <Rows fields={visible} />}</PhoneList>
      {showTechnical && (
        <div className="border-t border-border">
          <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex w-full items-center justify-between px-4 py-2.5 text-xs font-medium text-muted-foreground hover:bg-muted">
            Record IDs and sync
            <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} />
          </button>
          {open && <div className="border-t border-border"><Rows fields={technical} /></div>}
        </div>
      )}
    </Panel>
  );
}