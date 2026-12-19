import { useState } from 'react';
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { logNote } from '@/lib/activity-fns';
import useAccountAction from '@/hooks/useAccountAction';
import { differenceInCalendarDays, parseISO } from 'date-fns';

export function lastActivity(account) {
  if (!account.last_activity_at) return 'No activity recorded';
  const days = Math.max(0,differenceInCalendarDays(new Date(),parseISO(account.last_activity_at)));
  return `${days} ${days===1?'day':'days'} since activity`;
}

export default function LeadNudge({account,ae,close}) {
  const [body,setBody] = useState(`Hi ${ae}, could you follow up with ${account.account_name} and update the next step for ${account.deal_name || 'this deal'}? ${lastActivity(account)}.`);
  const save = useAccountAction(logNote,'Note saved to the account');
  const targets = [account.hubspot_record_id && 'HubSpot',account.has_rollout && account.monday_item_id && 'Monday.com'].filter(Boolean).join(' and ');
  return <Sheet open onOpenChange={open=>{if(!open && !save.isPending) close()}}>
    <SheetContent side="bottom" className="max-h-[90dvh] overflow-y-auto rounded-t-2xl bg-card pb-8">
      <SheetTitle className="pr-8">Nudge {ae}</SheetTitle>
      <SheetDescription className="my-3">This saves a shared note on {account.account_name} in {targets}. It won’t send a direct message.</SheetDescription>
      <Textarea aria-label="Note for AE" rows={5} maxLength={5000} value={body} disabled={save.isPending} onChange={e=>setBody(e.target.value)}/>
      <Button className="mt-4 w-full" disabled={!targets || !body.trim() || save.isPending} onClick={()=>save.mutate({account_id:account.id,body:body.trim(),kind:'note'},{onSuccess:r=>{if(!r?.error) close()}})}>{save.isPending?'Saving…':'Save note'}</Button>
    </SheetContent>
  </Sheet>;
}