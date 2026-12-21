import StatusBadge from "@/components/ui-kit/StatusBadge";
import PersonName from "@/components/admin/PersonName";
import { formatDateTime } from "@/lib/constants";

const statusTone = (v) => (/fail|error/i.test(v ?? "") ? "red" : /success|ok|done|processed/i.test(v ?? "") ? "green" : "gray");
const status = (v) => <StatusBadge value={v} tone={statusTone(v)} />;
// Team changes store emails as the old and new values: show the person's name instead.
const PEOPLE_FIELDS = ["CSM", "AE", "SE", "Owner"];
const valueOrName = (v, row) => (v && PEOPLE_FIELDS.includes(row.field) ? <PersonName email={v} /> : v ?? "—");

// The three logs the Admin page switches between in one panel.
export const ADMIN_LOGS = [
  {
    key: "changes", label: "Change log", entity: "ChangeLog", sort: "-changed_at",
    columns: [
      { key: "changed_at", label: "When", render: formatDateTime },
      { key: "changed_by_name", label: "Changed by", render: (v, row) => row.new_value === "deleted in HubSpot" ? "—" : v || <PersonName email={row.changed_by_email} /> },
      { key: "record_name", label: "Record" },
      { key: "field", label: "Field" },
      { key: "old_value", label: "From", render: (v, row) => row.new_value === "deleted in HubSpot" ? (row.hubspot_id ? `HubSpot ID: ${row.hubspot_id}` : "—") : valueOrName(v, row) },
      { key: "new_value", label: "To", render: valueOrName },
    ],
  },
  {
    key: "syncs", label: "Sync runs", entity: "SyncRun", sort: "-started_at",
    columns: [
      { key: "source", label: "Source" },
      { key: "status", label: "Status", render: status },
      { key: "started_at", label: "Started", render: formatDateTime },
      { key: "finished_at", label: "Finished", render: formatDateTime },
      { key: "rows_read", label: "Read" },
      { key: "rows_written", label: "Written" },
      { key: "activities_removed", label: "Removed" },
      { key: "error", label: "Error", render: (v) => <span className="text-danger-foreground">{v ?? ""}</span> },
    ],
  },
  {
    key: "webhooks", label: "Webhook events", entity: "WebhookEvent", sort: "-received_at",
    columns: [
      { key: "provider", label: "Provider" },
      { key: "event_type", label: "Event" },
      { key: "status", label: "Status", render: status },
      { key: "delivery_id", label: "Delivery ID", mono: true },
      { key: "received_at", label: "Received", render: formatDateTime },
    ],
  },
];