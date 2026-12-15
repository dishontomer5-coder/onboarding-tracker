import { createFileRoute } from "@tanstack/react-router";
import MetricStrip from "@/components/dashboard/MetricStrip";
import AtRiskTable from "@/components/dashboard/AtRiskTable";
import PastTargetList from "@/components/dashboard/PastTargetList";
import BlockersChart from "@/components/dashboard/BlockersChart";
import StageBreakdown from "@/components/dashboard/StageBreakdown";
import PlanHealthSplit from "@/components/dashboard/PlanHealthSplit";
import OverdueOwners from "@/components/dashboard/OverdueOwners";
import { useDashboardData } from "@/hooks/useDashboardData";
import MondayBoardPanel from "@/components/monday/MondayBoardPanel";
import { ErrorState } from "@/components/ui-kit/Panel";

export const Route = createFileRoute("/_authed/")({
  head: () => ({ meta: [{ title: "Dashboard · Onboarding Tracker" }] }),
  component: Dashboard,
});

function Dashboard() {
  const { data, loading, error, retry } = useDashboardData();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Dashboard</h1>
        <p className="mt-1 text-sm text-muted-foreground">Onboarding health across the accounts you can see.</p>
      </div>
      {error ? (
        <div className="card-surface"><ErrorState title="Couldn't load the dashboard" message="Account and task numbers didn't load, so nothing below is shown. Try again in a moment." onRetry={() => retry()} /></div>
      ) : (
        <MetricStrip metrics={data.metrics} loading={loading} />
      )}
      <MondayBoardPanel />
      {!error && <div className="grid gap-6 lg:grid-cols-5">
        <div className="min-w-0 space-y-6 lg:col-span-3">
          <AtRiskTable accounts={data.riskAccounts} loading={loading} />
          <PastTargetList accounts={data.pastTarget} loading={loading} />
          <BlockersChart rows={data.blockers} loading={loading} />
        </div>
        <div className="min-w-0 space-y-6 lg:col-span-2">
          <StageBreakdown rows={data.stages} loading={loading} />
          <PlanHealthSplit rows={data.health} loading={loading} />
          <OverdueOwners rows={data.overdue} loading={loading} />
        </div>
      </div>}
    </div>
  );
}