import { Link } from '@tanstack/react-router';
import { format, parseISO } from 'date-fns';
import { MessageCircle, NotebookPen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyRow, ErrorState, LoadingRows } from '@/components/ui-kit/Panel';
import { openWhatsApp } from '@/components/assistant/AssistantPanel';
import { formatUSD } from '@/lib/constants';
import useRepHome from '@/hooks/useRepHome';
import RepToday from '@/components/mobile/RepToday';

export default function RepHome({user,onLog}) {
  const {data,isPending,isError,refetch} = useRepHome(user);
  return <section className="-mt-3 space-y-3">
    <header className="flex items-center justify-between"><h1 className="page-title">Home</h1><Link to="/accounts" className="text-sm font-medium text-primary">Accounts</Link></header>
    {!user.email?.trim() ? <EmptyRow>No account email assigned.</EmptyRow> : isPending ? <LoadingRows rows={5}/> : isError ? <ErrorState title="Couldn't load your tasks and deals" onRetry={()=>refetch()}/> : <>
      <RepToday data={data}/>
      <section className="overflow-hidden rounded-xl border bg-card">
        <div className="bg-sidebar px-3.5 py-3 text-sidebar-primary">
          <h2 className="font-semibold">My deals at a glance</h2>
          <p className="mt-1 text-xs text-sidebar-foreground"><strong className="mr-1.5 text-2xl tracking-tight text-sidebar-primary">{formatUSD(data.amount)}</strong>open pipeline</p>
        </div>
        {!data.deals.length && <EmptyRow>No upcoming close dates.</EmptyRow>}
        <div className="divide-y px-3.5">{data.deals.map(a=><div key={a.id} className="flex items-center gap-2 py-1.5">
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{a.account_name}</p>
            <p className="truncate text-xs text-muted-foreground">{a.deal_amount!=null && `${formatUSD(a.deal_amount)} · `}Closes {format(parseISO(a.deal_close_date),'MMM d')}</p>
          </div>
          <Button asChild size="sm" variant="outline"><Link to="/accounts/$accountId" params={{accountId:a.id}} search={{full:undefined}} aria-label={`Raider brief for ${a.account_name}`}>Raider</Link></Button>
        </div>)}</div>
      </section>
    </>}
    <div>
      <button onClick={onLog} className="flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-ai text-lg font-semibold text-ai-foreground"><NotebookPen size={21}/>Log what happened</button>
      <button onClick={openWhatsApp} className="mx-auto flex items-center justify-center gap-1.5 text-sm text-primary underline underline-offset-4"><MessageCircle size={15}/>Prefer WhatsApp?</button>
    </div>
  </section>;
}