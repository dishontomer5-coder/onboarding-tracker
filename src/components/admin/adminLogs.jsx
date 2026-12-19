import StatusBadge from "@/components/ui-kit/StatusBadge";
import { formatDateTime } from "@/lib/constants";

const statusTone = (v) => (/fail|error/i.test(v ?? "") ? "red" : /success|ok|done|processed/i.test(v ?? "") ? "green" : "gray");
const status = (v) => <StatusBadge value={v} tone={statusTone(v)} />;

// The three logs the Admin page switches between in one panel.
export const ADMIN_LOGS = [
  {
    key: "changes", label: "Change log", entity: "ChangeLog", sort: "-changed_at",
    columns: [
      { key: "changed_at", label: "When", render: formatDateTime },
      { key: "changed_by_name", label: "Changed by", render: (v, row) => v || row.changed_by_email },
      { key: "record_name", label: "Record" },
      { key: "field", label: "Field" },
      { key: "old_value", label: "From" },
      { key: "new_value", label: "To" },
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