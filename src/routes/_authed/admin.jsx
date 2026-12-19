import { createFileRoute } from "@tanstack/react-router";
import { ShieldAlert } from "lucide-react";
import AdminTable from "@/components/admin/AdminTable";
import AdminLogsPanel from "@/components/admin/AdminLogsPanel";
import MondaySettings from "@/components/monday/MondaySettings";
import SyncPanel from "@/components/admin/SyncPanel";
import ErpNeedsMatching from "@/components/admin/ErpNeedsMatching";
import LiveUpdatesPanel from "@/components/admin/LiveUpdatesPanel";
import DemoResetPanel from "@/components/admin/DemoResetPanel";
import TerritoryMismatches from "@/components/admin/TerritoryMismatches";
import { runHubspotSyncNow } from "@/lib/hubspot-fns";
import { runMondaySyncNow } from "@/lib/monday-fns";
import { runErpSyncNow } from "@/lib/erp-fns";
import { formatDateTime } from "@/lib/constants";

export const Route = createFileRoute("/_authed/admin")({
  head: () => ({ meta: [{ title: "Admin · Ridgeline CRM" }] }),
  component: AdminPage,
});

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
      <div className="grid items-start gap-4 lg:grid-cols-3">
        <SyncPanel title="HubSpot sync" source="hubspot" runFn={runHubspotSyncNow} />
        <div className="min-w-0 space-y-2">
          <SyncPanel title="Monday.com sync" source="monday" runFn={runMondaySyncNow} />
          <MondaySettings />
        </div>
        <div className="min-w-0 space-y-2">
          <SyncPanel title="ERP sync" source="erp" runFn={runErpSyncNow} />
          <ErpNeedsMatching />
        </div>
      </div>
      <TerritoryMismatches userId={user.id} />
      <AdminLogsPanel />
      <LiveUpdatesPanel />
      <DemoResetPanel />
      <AdminTable title="Releases" entity="Release" sort="-merged_at" columns={RELEASE_COLUMNS} />
    </div>
  );
}