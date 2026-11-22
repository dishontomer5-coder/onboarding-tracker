import Panel from "@/components/ui-kit/Panel";
import StatusBadge from "@/components/ui-kit/StatusBadge";
import { formatDate } from "@/lib/constants";

const mono = (v) => <span className="font-mono text-xs">{v ?? "—"}</span>;

export default function AccountFields({ account: a }) {
  const fields = [
    ["Domain", mono(a.domain)],
    ["Customer status", a.customer_status ?? "—"],
    ["CSM", mono(a.csm_email)],
    ["Team", a.team ?? "—"],
    ["Monday.com group", a.monday_group ?? "—"],
    ["Stage", a.stage ?? "—"],
    ["Plan health", <StatusBadge value={a.plan_health} />],
    ["Usage health", <StatusBadge value={a.usage_health} />],
    ["Risk flag", a.risk_flag ? <StatusBadge value="Yes" tone="red" /> : "No"],
    ["Risk reason", a.risk_reason ?? "—"],
    ["Kickoff date", formatDate(a.kickoff_date)],
    ["Target go-live", formatDate(a.target_go_live)],
    ["monday item ID", mono(a.monday_item_id)],
    ["HubSpot company ID", mono(a.hubspot_company_id)],
    ["Base44 workspace ID", mono(a.base44_workspace_id)],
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