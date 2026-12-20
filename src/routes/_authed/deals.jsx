import { useState } from "react";
import { useIsMobile } from '@/hooks/use-mobile';
import PhoneDeals from '@/components/mobile/PhoneDeals';
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import PipelineSummary from "@/components/dashboard/PipelineSummary";
import { ErrorState } from "@/components/ui-kit/Panel";
import DealFilters from "@/components/deals/DealFilters";
import DealGrid from "@/components/deals/DealGrid";
import DealSearch from "@/components/deals/DealSearch";
import DealSheet from "@/components/deals/DealSheet";
import { useDealSummary, useDeals } from "@/hooks/useDeals";
import { DEAL_STATUSES } from "@/lib/dealRisk";

export const Route = createFileRoute("/_authed/deals")({
  validateSearch: (s) => ({
    q: typeof s.q === "string" && s.q ? s.q : undefined,
    status: typeof s.status === "string" && (DEAL_STATUSES[s.status] || s.status === 'closing_month') ? s.status : undefined,
    stage: typeof s.stage === "string" && s.stage ? s.stage : undefined,
  }),
  head: () => ({ meta: [{ title: "Deals · Ridgeline CRM" }] }),
  component: DealsPage,
});

function DealsPage() {
  const { q, status, stage } = Route.useSearch();
  const navigate = useNavigate();
  const phone = useIsMobile();
  const summary = useDealSummary();
  const deals = useDeals({ q, status, stage });
  const [selected, setSelected] = useState(null);
  const [open, setOpen] = useState(false);
  const setSearch = (patch) => navigate({ to: "/deals", search: (s) => ({ ...s, ...patch }) });
  if (phone) return <PhoneDeals {...{summary,deals,q,status,stage,setSearch}}/>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="page-title">Deals</h1>
        <DealSearch q={q} onSearch={(v) => setSearch({ q: v })} />
      </div>
      {summary.error ? (
        <div className="card-surface"><ErrorState title="Couldn't load the pipeline totals" onRetry={() => summary.retry()} /></div>
      ) : (
        <PipelineSummary rows={summary.rows} risk={summary.risk} loading={summary.loading} />
      )}
      <DealFilters status={status} stage={stage} stages={summary.stages} onChange={setSearch} />
      <DealGrid key={phone ? JSON.stringify([q,status,stage]) : 'desktop'} query={deals} filtered={!!(q || status || stage)} onOpen={(a) => {
        if (phone) return navigate({to:'/accounts/$accountId', params:{accountId:a.id}});
        setSelected(a); setOpen(true);
      }} />
      {!phone && <DealSheet account={selected} open={open} onClose={() => setOpen(false)} />}
    </div>
  );
}