import { Link } from '@tanstack/react-router';
import { Building2 } from 'lucide-react';
import useExecutivePipeline from '@/hooks/useExecutivePipeline';
import { ErrorState, LoadingRows } from '@/components/ui-kit/Panel';
import HomeAssistant from '@/components/mobile/HomeAssistant';

const tiles = [['Open pipeline',{}],['Pipeline at risk',{status:'at_risk'}],['Closing this month',{status:'closing_month'}]];
const money = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',notation:'compact',minimumFractionDigits:0,maximumFractionDigits:2});
const reason = a => a.erp_overdue_amount>0 ? 'Overdue' : a.erp_credit_hold ? 'Credit hold' : a.has_rollout && a.plan_health==='Off track' ? 'Off track' : 'No SE';

export default function ExecutiveHome({user,onAsk}) {
  const {data,isPending,isError,refetch} = useExecutivePipeline(user);
  return <section className="-mt-3 space-y-4">
    <header className="flex items-center justify-between">
      <h1 className="page-title">Home</h1>
      <Link to="/accounts" className="flex items-center gap-1.5 text-sm font-medium text-primary"><Building2 size={16}/>Accounts</Link>
    </header>
    {isPending ? <LoadingRows rows={5}/> : isError ? <ErrorState title="Couldn't load the pipeline" onRetry={()=>refetch()}/> : <>
      <div className="grid grid-cols-3 gap-2">
        {tiles.map(([label,search],i)=>{
          const {amount,count} = data.metrics[i];
          return <Link key={label} to="/deals" search={search} className={`flex min-w-0 flex-col items-start rounded-xl border px-2.5 py-3 active:opacity-80 ${i===0?'border-sidebar bg-sidebar text-sidebar-primary':'bg-card'}`}>
            <span className="min-h-8 text-xs font-medium leading-4 opacity-85">{label}</span>
            <strong className={`my-1 text-[clamp(1rem,5vw,1.5rem)] tracking-tight ${i===1?'text-danger':''}`}>{money.format(amount)}</strong>
            <span className="text-xs opacity-80">{count} {count===1?'deal':'deals'}</span>
          </Link>;
        })}
      </div>
      <section className="rounded-xl border bg-card px-3.5">
        <h2 className="py-3 font-semibold">Needs you</h2>
        {!data.top.length && <p className="pb-4 text-sm text-muted-foreground">No open deals at risk.</p>}
        {data.top.map(a=><Link key={a.id} to="/accounts/$accountId" params={{accountId:a.id}} className="flex min-h-12 w-full items-center gap-2 whitespace-nowrap border-t text-sm">
          <span className="min-w-0 flex-1 truncate font-semibold">{a.account_name}</span>
          <span>{a.deal_amount!=null && money.format(a.deal_amount)}</span>
          <span className="w-[4.75rem] rounded-md bg-danger-subtle py-1 text-center text-xs font-medium text-danger-foreground">{reason(a)}</span>
        </Link>)}
      </section>
    </>}
    <HomeAssistant onAsk={onAsk}/>
    {data && !isError && <div aria-label="Open pipeline by territory" className="grid grid-cols-2 divide-x text-center text-sm text-muted-foreground">
      {['West','East'].map(region=><span key={region}>{region} <strong className="ml-1 text-foreground">{money.format(data.regions[region]??0)}</strong></span>)}
    </div>}
  </section>;
}