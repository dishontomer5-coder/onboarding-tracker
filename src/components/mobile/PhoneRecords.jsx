import { useState } from 'react';
import { DEAL_STATUSES, STATUS_TONE, dealStatus } from '@/lib/dealRisk';
import { formatUSD, toneOf } from '@/lib/constants';
import { EmptyRow, ErrorState, LoadingRows } from '@/components/ui-kit/Panel';
import usePhonePreview from '@/hooks/usePhonePreview';
import CompactRow from '@/components/mobile/CompactRow';
import RecordSheet from '@/components/mobile/RecordSheet';

export default function PhoneRecords({items,query,scope,deal}) {
  const [id,select] = useState(null);
  const {visible,more} = usePhonePreview(items,scope);
  const selected = items.find(a=>a.id===id);
  if(query.isLoadingError) return <ErrorState onRetry={()=>query.refetch()}/>;
  if(query.isPending) return <LoadingRows/>;
  if(!items.length) return <EmptyRow>No matching {deal?'deals':'accounts'}.</EmptyRow>;
  return <>
    <ul className="border-t">{visible.map(a=>{
      const status = dealStatus(a);
      const detail = deal ? [a.deal_amount!=null && formatUSD(a.deal_amount),a.deal_stage].filter(Boolean).join(' · ') : a.attention_reason || a.stage || a.deal_stage;
      return <CompactRow key={a.id} name={deal && a.deal_name || a.account_name} detail={detail} onOpen={()=>select(a.id)}
        status={deal?DEAL_STATUSES[status]:a.attention_flag?'Needs attention':a.plan_health || a.customer_status}
        tone={deal?STATUS_TONE[status]:a.attention_flag?'red':toneOf(a.plan_health || a.customer_status)}/>;
    })}</ul>
    {more || (query.hasNextPage && <button className="w-full text-sm font-medium text-primary" disabled={query.isFetchingNextPage} onClick={()=>query.fetchNextPage()}>{query.isFetchingNextPage?'Loading…':'Load more'}</button>)}
    {selected && <RecordSheet account={selected} deal={deal} close={()=>select(null)}/>}
  </>;
}