import { useState } from 'react';
import { endOfWeek, format, parseISO } from 'date-fns';
import { useAuth } from '@/lib/AuthContext';
import { toneOf } from '@/lib/constants';
import { taskProgress } from '@/lib/taskProgress';
import { canEditRecord } from '@/lib/permissions';
import { updateTask } from '@/lib/edit-fns';
import useAccountAction from '@/hooks/useAccountAction';
import usePhonePreview from '@/hooks/usePhonePreview';
import ListHeader from '@/components/mobile/ListHeader';
import CompactRow from '@/components/mobile/CompactRow';
import RecordSheet from '@/components/mobile/RecordSheet';
import { Checkbox } from '@/components/ui/checkbox';
import { EmptyRow, LoadingRows, ErrorState } from '@/components/ui-kit/Panel';

const labels = ['Overdue','Today','This week','Later'];
export default function PhoneTasks({rows,shown,view,sort,owner,owners,nameOf,set,today,loading,failed,retry,views,sorts}) {
  const {user} = useAuth();
  const [q,search] = useState('');
  const [id,select] = useState(null);
  const done = useAccountAction(updateTask,'Task marked done on Monday.com');
  const end = format(endOfWeek(parseISO(today),{weekStartsOn:1}),'yyyy-MM-dd');
  const week = rows.filter(t=>t.status!=='Done' && t.due_date>=today && t.due_date<=end).length;
  const overdue = rows.filter(t=>views.overdue.test(t,today)).length;
  const group = t => !t.due_date ? 3 : t.due_date<today ? (t.status==='Done'?4:0) : t.due_date===today?1:t.due_date<=end?2:3;
  const matching = shown.filter(t=>[t.title,t.account?.account_name].join(' ').toLowerCase().includes(q.toLowerCase())).sort((a,b)=>group(a)-group(b));
  const {visible,more} = usePhonePreview(matching,JSON.stringify([view,owner,sort,q]));
  const selected = rows.find(t=>t.id===id);
  return <div className="-mx-4 -mt-6 bg-card">
    <ListHeader title="Tasks" summary={!failed && !loading && <><strong>{overdue} overdue</strong> · {week} due this week</>} query={q} onSearch={search} sorts={Object.entries(sorts).map(([k,v])=>[k,v.label])} sort={sort} onSort={sort=>set({sort})} filters={Object.entries(views).map(([k,v])=>[k,v.label])} active={view} onFilter={view=>set({view})}>
      <select className="max-w-40 shrink-0 rounded-full border bg-card px-3 text-xs" aria-label="Owner" value={owner??''} onChange={e=>set({owner:e.target.value||undefined})}><option value="">Everyone</option>{[...new Set([user.email.toLowerCase(),...owners])].map(o=><option key={o} value={o}>{nameOf(o)}</option>)}</select>
    </ListHeader>
    {failed ? <ErrorState onRetry={retry}/> : loading ? <LoadingRows/> : !visible.length ? <EmptyRow>No matching tasks.</EmptyRow> : [...labels,'Completed'].map((label,i)=>{
      const tasks = visible.filter(t=>group(t)===i);
      return tasks.length>0 && <section key={label}><h2 className="sticky top-14 z-10 border-y bg-background px-4 py-1.5 text-xs font-semibold text-muted-foreground">{label}</h2>
        <ul>{tasks.map(t=><CompactRow key={t.id} name={t.title} detail={t.account?.account_name || t.due_date ? <span className="flex"><span className="truncate">{t.account?.account_name}</span>{t.due_date && <span className="shrink-0 whitespace-pre">{t.account?.account_name && ' · '}{format(parseISO(t.due_date),'MMM d')}</span>}</span> : null} tone={toneOf(t.status)} status={t.status} bar={taskProgress(t)?.tone} onOpen={()=>select(t.id)}>
          <label className="grid size-12 place-items-center"><Checkbox aria-label={`Mark ${t.title} done`} checked={t.status==='Done'} disabled={done.isPending||t.status==='Done'||!canEditRecord(user,t.account)} onCheckedChange={()=>{if(window.confirm(`Mark “${t.title}” done on Monday.com?`)) done.mutate({id:t.id,status:'Done'})}}/></label>
        </CompactRow>)}</ul></section>;
    })}
    {more}
    {selected && <RecordSheet task={selected} account={selected.account} close={()=>select(null)}/>}
  </div>;
}