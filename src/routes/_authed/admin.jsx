import { createFileRoute } from "@tanstack/react-router";
import { ShieldAlert } from "lucide-react";
import AdminTable from "@/components/admin/AdminTable";
import MondaySettings from "@/components/monday/MondaySettings";
import SyncPanel from "@/components/admin/SyncPanel";
import LiveUpdatesPanel from "@/components/admin/LiveUpdatesPanel";
import DemoResetPanel from "@/components/admin/DemoResetPanel";
import { runHubspotSyncNow } from "@/lib/hubspot-fns";
import { runMondaySyncNow } from "@/lib/monday-fns";
import { runErpSyncNow } from "@/lib/erp-fns";
import ErpMatchPanel from "@/components/admin/ErpMatchPanel";
import StatusBadge from "@/components/ui-kit/StatusBadge";
import { formatDateTime } from "@/lib/constants";

export const Route = createFileRoute("/_authed/admin")({
  head: () => ({ meta: [{ title: "Admin · Ridgeline CRM" }] }),
  component: AdminPage,
});

const statusTone = (v) => (/fail|error/i.test(v ?? "") ? "red" : /success|ok|done|processed/i.test(v ?? "") ? "green" : "gray");
const status = (v) => <StatusBadge value={v} tone={statusTone(v)} />;

const SYNC_COLUMNS = [
  { key: "source", label: "Source" },
  { key: "status", label: "Status", render: status },
  { key: "started_at", label: "Started", render: formatDateTime },
  { key: "finished_at", label: "Finished", render: formatDateTime },
  { key: "rows_read", label: "Read" },
  { key: "rows_written", label: "Written" },
  { key: "error", label: "Error", render: (v) => <span className="text-danger-foreground">{v ?? ""}</span> },
];
const CHANGE_COLUMNS = [
  { key: "changed_at", label: "When", render: formatDateTime },
  { key: "changed_by_name", label: "Changed by", render: (v, row) => v || row.changed_by_email },
  { key: "record_name", label: "Record" },
  { key: "field", label: "Field" },
  { key: "old_value", label: "From" },
  { key: "new_value", label: "To" },
];
const WEBHOOK_COLUMNS = [
  { key: "provider", label: "Provider" },
  { key: "event_type", label: "Event" },
  { key: "status", label: "Status", render: status },
  { key: "delivery_id", label: "Delivery ID", mono: true },
  { key: "received_at", label: "Received", render: formatDateTime },
];
const RELEASE_COLUMNS = [
  { key: "pr_number", label: "PR", mono: true, render: (v) => (v ? `#${v}` : "—") },
  { key: "title", label: "Title" },
  { key: "merged_by", label: "Merged by" },
  { key: "merged_at", label: "Merged", render: formatDateTime },
  { key: "commit_sha", label: "Commit", mono: true, render: (v) => v?.slice(0, 7) ?? "—" },
];

function AdminPage() {
  const { user } = Route.useRouteContext();
  if (user?.role !== "admin") {
    return (
      <div className="card-surface flex flex-col items-center p-10 text-center">
        <ShieldAlert className="h-8 w-8 text-muted-foreground" />
        <p className="mt-3 font-medium">Admins only</p>
        <p className="mt-1 text-sm text-muted-foreground">You don't have access to this page.</p>
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <h1 className="page-title">Admin</h1>
      <SyncPanel title="HubSpot sync" source="hubspot" buttonLabel="Sync HubSpot now" runFn={runHubspotSyncNow} subtitle="Runs automatically every 5 minutes" />
      <SyncPanel title="Monday.com sync" source="monday" buttonLabel="Sync Monday.com now" runFn={runMondaySyncNow} />
      <SyncPanel title="ERP sync (Supabase)" source="erp" buttonLabel="Sync now" runFn={runErpSyncNow} subtitle="Read only. Runs automatically every 5 minutes" />
      <ErpMatchPanel />
      <MondaySettings />
      <LiveUpdatesPanel />
      <DemoResetPanel />
      <AdminTable title="Change log" entity="ChangeLog" sort="-changed_at" columns={CHANGE_COLUMNS} preview={5} />
      <AdminTable title="Sync runs" entity="SyncRun" sort="-started_at" columns={SYNC_COLUMNS} preview={5} />
      <AdminTable title="Webhook events" entity="WebhookEvent" sort="-received_at" columns={WEBHOOK_COLUMNS} preview={5} />
      <AdminTable title="Releases" entity="Release" sort="-merged_at" columns={RELEASE_COLUMNS} />
    </div>
  );
}