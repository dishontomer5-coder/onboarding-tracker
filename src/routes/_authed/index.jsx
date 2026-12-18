import { createFileRoute } from "@tanstack/react-router";
import MetricStrip from "@/components/dashboard/MetricStrip";
import AtRiskTable from "@/components/dashboard/AtRiskTable";
import PastTargetList from "@/components/dashboard/PastTargetList";
import BlockersChart from "@/components/dashboard/BlockersChart";
import OverdueOwners from "@/components/dashboard/OverdueOwners";
import PipelineCard from "@/components/dashboard/PipelineCard";
import BigDealsNoSe from "@/components/dashboard/BigDealsNoSe";
import PipelineSummary from "@/components/dashboard/PipelineSummary";
import StalledDeals from "@/components/dashboard/StalledDeals";
import { useDashboardData } from "@/hooks/useDashboardData";
import MondayBoardPanel from "@/components/monday/MondayBoardPanel";
import NewAccountDialog from "@/components/accounts/NewAccountDialog";
import { ErrorState } from "@/components/ui-kit/Panel";

export const Route = createFileRoute("/_authed/")({
  head: () => ({ meta: [{ title: "Dashboard · Ridgeline CRM" }] }),
  component: Dashboard,
});

function Dashboard() {
  const { data, loading, error, retry } = useDashboardData();
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="mt-1 text-sm text-muted-foreground">Onboarding health across the accounts you can see.</p>
        </div>
        <NewAccountDialog />
      </div>
      {error ? (
        <div className="card-surface"><ErrorState title="Couldn't load the dashboard" message="Account and task numbers didn't load, so nothing below is shown. Try again in a moment." onRetry={() => retry()} /></div>
      ) : (
        <>
          <PipelineSummary rows={data.pipeline} risk={data.pipelineRisk} loading={loading} />
          <MetricStrip metrics={data.metrics} loading={loading} />
        </>
      )}
      {/* Most urgent first: what needs attention and what's late, then who has overdue work, then the board overview. */}
      {!error && <div className="grid gap-6 lg:grid-cols-5">
        <div className="min-w-0 space-y-6 lg:col-span-3">
          <AtRiskTable accounts={data.riskAccounts} loading={loading} />
          <PastTargetList accounts={data.pastTarget} loading={loading} />
          <StalledDeals accounts={data.stalled} total={data.stalledCount} loading={loading} />
        </div>
        <div className="min-w-0 space-y-6 lg:col-span-2">
          <OverdueOwners rows={data.overdue} loading={loading} />
          <BlockersChart rows={data.blockers} loading={loading} />
          <PipelineCard rows={data.pipeline} loading={loading} />
          <BigDealsNoSe accounts={data.bigDeals} total={data.bigDealsCount} loading={loading} />
        </div>
      </div>}
      <MondayBoardPanel />
    </div>
  );
}