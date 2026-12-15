import Panel from "@/components/ui-kit/Panel";
import StatusBadge from "@/components/ui-kit/StatusBadge";
import { formatDate, formatDateTime } from "@/lib/constants";

const mono = (v) => <span className="font-mono text-xs">{v ?? "—"}</span>;
const yesNo = (v) => (v == null ? "—" : v ? "Yes" : "No");
const money = (v) => (v == null ? "—" : v.toLocaleString("en-US", { maximumFractionDigits: 0 }));

export default function AccountFields({ account: a }) {
  const fields = [
    ["Domain", mono(a.domain)],
    ["Customer status", a.customer_status ?? "—"],
    ["In HubSpot", yesNo(a.in_hubspot)],
    ["CS team", a.team ?? "—"],
    ["CSM", mono(a.csm_email)],
    ["AE", mono(a.ae_email)],
    ["SE", mono(a.se_email)],
    ["Deal", a.deal_name ?? "—"],
    ["Deal stage", a.deal_stage ?? "—"],
    ["Deal type", a.deal_type ?? "—"],
    ["Deal amount", money(a.deal_amount)],
    ["Deal close date", formatDate(a.deal_close_date)],
    ["Closed won", yesNo(a.deal_is_closed_won)],
    ["Rollout on Monday.com", yesNo(a.has_rollout)],
    ["Monday.com group", a.monday_group ?? "—"],
    ["Stage", a.stage ?? "—"],
    ["Plan health", <StatusBadge value={a.plan_health} />],
    ["Kickoff date", formatDate(a.kickoff_date)],
    ["Target go-live", formatDate(a.target_go_live)],
    ["Attention", a.attention_flag ? <StatusBadge value={a.attention_reason || "Yes"} tone="red" /> : "No"],
    ["monday item ID", mono(a.monday_item_id)],
    ["HubSpot record ID", mono(a.hubspot_record_id)],
    ["Base44 workspace ID", mono(a.base44_workspace_id)],
    ["HubSpot synced", formatDateTime(a.hubspot_synced_at)],
  ];
  return (
    <Panel title="Account details">
      <dl className="divide-y divide-border">
        {fields.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-4 px-4 py-2.5 text-sm">
            <dt className="shrink-0 text-muted-foreground">{label}</dt>
            <dd className="min-w-0 break-words text-right">{value}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}