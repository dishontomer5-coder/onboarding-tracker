import { useState } from 'react';
import { DEAL_STATUSES } from '@/lib/dealRisk';
import ListHeader from '@/components/mobile/ListHeader';
import PhoneRecords from '@/components/mobile/PhoneRecords';

const money = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',notation:'compact',minimumFractionDigits:0,maximumFractionDigits:2});
const sorts = [['amount','Highest amount'],['close','Earliest close date'],['name','Deal name']];
export default function PhoneDeals({summary,deals,q,status,stage,setSearch}) {
  const [sort, setSort] = useState('amount');
  const total = summary.rows.reduce((n,r)=>n+r.amount,0);
  const items = deals.data?.pages.flatMap(p=>p.items) ?? [];
  if(sort==='close') items.sort((a,b)=>(a.deal_close_date||'9999').localeCompare(b.deal_close_date||'9999'));
  if(sort==='name') items.sort((a,b)=>(a.deal_name||a.account_name).localeCompare(b.deal_name||b.account_name));
  return <div className="-mx-4 -mt-6 bg-card">
    <ListHeader title="Deals" summary={summary.error ? <button onClick={()=>summary.retry()}>Retry totals</button> : !summary.loading && <><strong>{money.format(total)} open</strong> · {money.format(summary.risk.amount)} at risk</>}
      query={q} onSearch={q=>setSearch({q:q||undefined})} sorts={sorts} sort={sort} onSort={setSort}
      filters={[[ '', 'All'],...(status==='closing_month' ? [['closing_month','Closing this month']] : []),...Object.entries(DEAL_STATUSES)]} active={status||''} onFilter={status=>setSearch({status:status||undefined})}>
      <select aria-label="Stage" className="max-w-44 shrink-0 rounded-full border bg-card px-3 text-xs" value={stage||''} onChange={e=>setSearch({stage:e.target.value||undefined})}>
        <option value="">All stages</option>{summary.stages.map(s=><option key={s}>{s}</option>)}
      </select>
    </ListHeader>
    <PhoneRecords deal items={items} query={deals} scope={JSON.stringify([q,status,stage,sort])}/>
  </div>;
}