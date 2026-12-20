import { useState } from 'react';
import { useAuth } from '@/lib/AuthContext';
import { canEditRecord } from '@/lib/permissions';
import { TASK_STATUSES, formatDate } from '@/lib/constants';
import usePeopleNames from '@/hooks/usePeopleNames';
import useAccountAction from '@/hooks/useAccountAction';
import { updateTask } from '@/lib/edit-fns';
import { Button } from '@/components/ui/button';

export default function TaskActions({task, close}) {
  const {user} = useAuth();
  const {nameOf} = usePeopleNames();
  const save = useAccountAction(updateTask, 'Task updated on Monday.com');
  const [patch, setPatch] = useState({});
  const a = task.account;
  if (!a || !canEditRecord(user,a)) return <p className="text-sm">{[task.status,task.due_date && formatDate(task.due_date),task.owner_email && nameOf(task.owner_email)].filter(Boolean).join(' · ')}</p>;
  const owners = [...new Set([a.csm_email,a.ae_email,a.se_email,task.owner_email].filter(Boolean).map(x => x.toLowerCase()))];
  const field = (key) => ({className:'w-full rounded-md border bg-card px-2 text-sm text-foreground', value:patch[key] ?? task[key] ?? '', onChange:e => setPatch({...patch,[key]:e.target.value})});
  return <form className="grid grid-cols-2 gap-3 text-xs text-muted-foreground" onSubmit={e => {
    e.preventDefault(); save.mutate({id:task.id,...patch},{onSuccess:r => {if(!r?.error) close()}});
  }}>
    <label>Status<select {...field('status')} required><option disabled value="">Set status</option>{TASK_STATUSES.map(s => <option key={s}>{s}</option>)}</select></label>
    <label className="min-w-0">Due date<input type="date" {...field('due_date')} required={patch.due_date !== undefined}/></label>
    <label className="col-span-2">Reassign<select {...field('owner_email')}><option value="" disabled>Unassigned</option>{owners.map(o => <option key={o} value={o}>{nameOf(o)}</option>)}</select></label>
    <Button disabled={!Object.keys(patch).length || save.isPending} className="col-span-2">{save.isPending ? 'Saving…' : 'Save changes'}</Button>
  </form>;
}