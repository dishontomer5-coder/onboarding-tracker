import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ChevronRight, Sparkles } from 'lucide-react';
import { useLeadPipeline } from '@/hooks/useLeadPipeline';
import { ErrorState, LoadingRows, EmptyRow } from '@/components/ui-kit/Panel';
import { Button } from '@/components/ui/button';
import { personName } from '@/lib/people';
import LeadList from '@/components/mobile/LeadList';
import LeadAssign from '@/components/mobile/LeadAssign';
import LeadNudge, { lastActivity } from '@/components/mobile/LeadNudge';

const titles = {open:'Open pipeline',risk:'Pipeline at risk',onboarding:'Off-track rollouts'};
const money = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',notation:'compact',minimumFractionDigits:0,maximumFractionDigits:2});

export default function LeadHome({user,onAsk}) {
  const {data,isPending,isError,refetch} = useLeadPipeline(user);
  const [panel,setPanel] = useState(null);
  const close = ()=>setPanel(null);
  return <section className="-mt-3 space-y-3">
    <header className="flex items-center justify-between"><h1 className="page-title">{user.territory} overview</h1><Link to="/accounts" className="text-sm font-medium text-primary">Accounts</Link></header>
    {!user.territory?.trim() ? <EmptyRow>No territory assigned. Ask an admin to assign one.</EmptyRow> : isPending ? <LoadingRows rows={5}/> : isError ? <ErrorState onRetry={()=>refetch()}/> : <>
      <div className="grid grid-cols-2 gap-3">{['open','risk'].map(key=><button key={key} onClick={()=>setPanel({key})} className={`rounded-xl border p-3 text-left ${key==='open'?'border-sidebar bg-sidebar text-sidebar-primary':'bg-card'}`}>
        <span className="text-sm font-medium">{titles[key]}</span>
        <strong className={`block text-2xl tracking-tight ${key==='risk'?'text-danger':''}`}>{money.format(data[key].amount)}</strong>
        <span className="text-xs opacity-80">{data[key].count} {data[key].count===1?'deal':'deals'}</span>
      </button>)}</div>
      <section className="rounded-xl border bg-card px-3"><h2 className="py-2.5 font-semibold">Stalled</h2>
        {!data.stalled.length && <EmptyRow>No open deals.</EmptyRow>}
        {data.stalled.map(a=><div key={a.id} className="flex items-center gap-2 border-t py-1.5">
          <Link to="/accounts/$accountId" params={{accountId:a.id}} className="flex min-w-0 flex-1 flex-col items-start justify-center">
            <span className="w-full truncate text-sm font-semibold">{a.account_name}</span>
            <span className="text-xs text-muted-foreground">{a.deal_amount!=null && `${money.format(a.deal_amount)} · `}{lastActivity(a)}</span>
          </Link>
          {a.ae_email ? <Button size="sm" variant="outline" onClick={()=>setPanel({key:'nudge',account:a})}>Nudge</Button> : <span className="text-xs text-muted-foreground">No AE</span>}
        </div>)}
      </section>
      <section className="rounded-xl border bg-card px-3"><h2 className="py-2.5 font-semibold">No SE <span className="ml-1 text-xs font-normal text-muted-foreground">Over $100,000</span></h2>
        <LeadList kind="missing" user={user} onAssign={account=>setPanel({key:'assign',account})}/>
      </section>
      <button className="flex w-full items-center gap-2 rounded-xl border bg-card p-3" onClick={()=>setPanel({key:'onboarding'})}><span className="mr-auto font-semibold">Onboarding</span><span className="text-sm font-medium">{data.onboarding} off track</span><ChevronRight size={17}/></button>
      {panel?.key==='assign' && <LeadAssign user={user} account={panel.account} close={close}/>}
      {panel?.key==='nudge' && <LeadNudge account={panel.account} ae={personName(panel.account.ae_email)} close={close}/>}
      {titles[panel?.key] && <LeadList user={user} kind={panel.key} title={titles[panel.key]} close={close}/>}
    </>}
    <button onClick={onAsk} className="flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-ai text-lg font-semibold text-ai-foreground"><Sparkles size={22}/>Raider</button>
  </section>;
}