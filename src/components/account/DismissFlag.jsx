import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { dismissAttention } from '@/lib/dismiss-attention';
import { Dialog, DialogTrigger, DialogContent, DialogTitle, DialogDescription, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';

export default function DismissFlag({ account, flag }) {
  const [open, setOpen] = useState(false);
  const client = useQueryClient();
  const dismiss = useServerFn(dismissAttention);
  const save = useMutation({
    mutationFn: fields => dismiss({ data: { id: account.id, flag, ...fields } }),
    onSuccess: () => {
      setOpen(false);
      toast.success('Flag dismissed');
      for (const key of ['dashboard','accounts','account','timeline','admin-logs']) client.invalidateQueries({ queryKey: [key] });
    },
  });
  return <Dialog open={open} onOpenChange={next => { if (!save.isPending) { save.reset(); setOpen(next); } }}>
    <DialogTrigger asChild><button type="button" aria-label={`Dismiss ${flag} for ${account.account_name}`} className="min-h-8 text-xs font-medium text-primary hover:underline">Dismiss</button></DialogTrigger>
    <DialogContent className="sm:max-w-md">
      <DialogHeader><DialogTitle>Dismiss flag for {account.account_name}</DialogTitle><DialogDescription>{flag}</DialogDescription></DialogHeader>
      <form className="space-y-4" onSubmit={e => { e.preventDefault(); save.mutate(Object.fromEntries(new FormData(e.currentTarget))); }}>
        <fieldset><legend className="mb-2 text-sm font-medium">Dismiss for</legend>
          <div className="flex flex-wrap gap-4">{[['week','One week'], ['month','One month'], ['forever','Forever']].map(([value,label]) => <label key={value} className="flex items-center gap-2 text-sm"><input type="radio" name="duration" value={value} defaultChecked={value === 'week'} className="accent-primary" />{label}</label>)}</div>
        </fieldset>
        <label className="block text-sm font-medium">Reason (optional)<Textarea className="mt-2 font-normal" name="reason" maxLength={500} /></label>
        <p className="text-xs text-muted-foreground">This hides only this flag for everyone. Temporary dismissals end on the first sync after expiry.</p>
        {save.isError && <p role="alert" className="text-sm text-danger">Couldn’t dismiss this flag. Refresh the account to check its status and your access.</p>}
        <DialogFooter><Button type="button" variant="outline" disabled={save.isPending} onClick={() => setOpen(false)}>Cancel</Button><Button disabled={save.isPending} type="submit">{save.isPending ? 'Dismissing…' : 'Dismiss flag'}</Button></DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}