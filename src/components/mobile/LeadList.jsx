import { Link } from '@tanstack/react-router';
import { useLeadList } from '@/hooks/useLeadPipeline';
import { EmptyRow, ErrorState, LoadingRows } from '@/components/ui-kit/Panel';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { formatUSD } from '@/lib/constants';
import { leadsTerritory } from '@/lib/permissions';

export default function LeadList({user,kind,title,close,onAssign}) {
  const query = useLeadList(user,kind);
  const items = query.data?.pages.flatMap(p=>p.items) ?? [];
  const missing = kind==='missing';
  const content = query.isPending ? <LoadingRows/> : query.isLoadingError ? <ErrorState onRetry={()=>query.refetch()}/> : !items.length ? <EmptyRow>{missing?'No deals over $100,000 are missing an SE.':'No matching accounts.'}</EmptyRow> : <>
    {items.map(a=><div key={a.id} className="flex items-center gap-2 border-t py-1">
      <Link className="flex min-w-0 flex-1 flex-col items-start justify-center" to="/accounts/$accountId" params={{accountId:a.id}}>
        <span className="w-full truncate text-sm font-semibold">{a.account_name}</span>
        <span className="w-full truncate text-xs text-muted-foreground">{kind==='onboarding' ? a.stage || a.plan_health : [a.deal_amount!=null && formatUSD(a.deal_amount),a.deal_stage].filter(Boolean).join(' · ')}</span>
      </Link>
      {missing && (user.role==='admin' || leadsTerritory(user,a.territory)) && <Button size="sm" variant="outline" onClick={()=>onAssign(a)}>Assign SE</Button>}
    </div>)}
    {query.hasNextPage && <button disabled={query.isFetchingNextPage} className="w-full border-t text-sm font-medium text-primary" onClick={()=>query.fetchNextPage()}>{query.isFetchingNextPage?'Loading…':query.isFetchNextPageError?'Try again':'Load more'}</button>}
  </>;
  if(missing) return content;
  return <Sheet open onOpenChange={open=>!open && close()}><SheetContent side="bottom" aria-describedby={undefined} className="max-h-[85dvh] overflow-y-auto rounded-t-2xl bg-card pb-8">
    <SheetTitle className="mb-3 pr-8">{user.territory} · {title}</SheetTitle>{content}
  </SheetContent></Sheet>;
}