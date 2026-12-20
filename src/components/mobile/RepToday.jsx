import { format, parseISO } from 'date-fns';
import { Square, Loader2 } from 'lucide-react';
import { EmptyRow } from '@/components/ui-kit/Panel';
import useAccountAction from '@/hooks/useAccountAction';
import { updateTask } from '@/lib/edit-fns';

export default function RepToday({data}) {
  const done = useAccountAction(updateTask,'Task marked done on Monday.com');
  return <section className="rounded-xl border bg-card px-3.5">
    <h2 className="py-3 text-lg font-semibold">Today</h2>
    {!data.tasks.length && <EmptyRow>No tasks overdue or due today.</EmptyRow>}
    {data.tasks.map(task=>{
      const late = task.due_date < data.today;
      const name = data.names.get(task.account_monday_item_id);
      return <button key={task.id} disabled={done.isPending} aria-label={`Mark ${task.title} done${name ? ` for ${name}` : ''}`} className="flex w-full items-center gap-3 border-t py-2.5 text-left active:bg-muted" onClick={()=>{
        if(window.confirm(`Mark “${task.title}”${name ? ` for ${name}` : ''} done on Monday.com?`)) done.mutate({id:task.id,status:'Done'});
      }}>
        {done.isPending && done.variables?.id===task.id ? <Loader2 size={19} className="shrink-0 animate-spin"/> : <Square size={19} className="shrink-0 text-primary"/>}
        <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{task.title}</span>
          <span className="flex gap-2 text-xs text-muted-foreground">{name && <span className="truncate">{name}</span>}<span className={late?'shrink-0 font-medium text-danger':'shrink-0'}>{late?`Overdue · ${format(parseISO(task.due_date),'MMM d')}`:'Due today'}</span></span>
        </span>
      </button>;
    })}
  </section>;
}