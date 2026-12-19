import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { NotebookPen, Sparkles } from 'lucide-react';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import TaskActions from '@/components/mobile/TaskActions';
import LogNoteBox from '@/components/account/LogNoteBox';
import AccountTeamDialog from '@/components/account/AccountTeamDialog';
import DealCard from '@/components/account/DealCard';
import AccountEditControls from '@/components/account/AccountEditControls';
import MobileBrief from '@/components/mobile/MobileBrief';
import { useAssistant } from '@/lib/AssistantContext';
import { useAuth } from '@/lib/AuthContext';
import { canEditDeal, canEditRecord, leadsTerritory } from '@/lib/permissions';
import { riskReasons } from '@/lib/dealRisk';

export default function RecordSheet({account:a, task, deal, close}) {
  const {user} = useAuth();
  const {ask} = useAssistant();
  const [note,setNote] = useState(false);
  const editable = canEditRecord(user,a);
  const canLog = editable && ((a.hubspot_record_id && a.in_hubspot !== false) || (a.has_rollout && a.monday_item_id));
  const info = task ? [a?.account_name,task.blocker_type].filter(Boolean).join(' · ') : deal ? riskReasons(a).join(' · ') : a.attention_reason;
  return <Sheet open onOpenChange={open => !open && close()}>
    <SheetContent side="bottom" aria-describedby={undefined} onOpenAutoFocus={e => e.preventDefault()} className="max-h-[90dvh] space-y-4 overflow-y-auto rounded-t-2xl bg-card p-5 pb-8 [overflow-wrap:anywhere]">
      <SheetTitle className="pr-8">{task?.title || a?.account_name}</SheetTitle>
      {info && <p className="text-sm text-muted-foreground">{info}</p>}
      {task && <TaskActions task={task} close={close}/>}
      {a && <>
        <div className="flex flex-wrap gap-2 text-sm [&>button]:inline-flex [&>button]:items-center [&>button]:gap-2">
          {canLog && <Button variant="outline" aria-expanded={note} onClick={()=>setNote(!note)}><NotebookPen/>{note?'Close note':'Log note'}</Button>}
          <Button className="bg-ai text-ai-foreground" onClick={()=>{close();ask(task ? `Brief me on ${a.account_name}, focusing on the task “${task.title}”` : `Brief me on ${a.account_name}`)}}><Sparkles/>Ask AI</Button>
          {!task && (user.role==='admin'||leadsTerritory(user,a.territory)) && a.hubspot_record_id && a.in_hubspot!==false && <AccountTeamDialog account={a} showLabel/>}
        </div>
        {note && <LogNoteBox account={a}/>}
        {!task && <>
          {editable && a.has_rollout && a.monday_item_id && <details><summary className="cursor-pointer border-t py-3 text-sm font-medium">Change rollout status or dates</summary><AccountEditControls account={a}/></details>}
          {canEditDeal(user,a) && a.hubspot_deal_id && <details><summary className="cursor-pointer border-t py-3 text-sm font-medium">Change deal stage or close date</summary><DealCard account={a}/></details>}
          <MobileBrief account={a} embedded/>
        </>}
        <Button asChild variant="outline" className="w-full"><Link to="/accounts/$accountId" params={{accountId:a.id}} search={{full:true}}>Open full page</Link></Button>
      </>}
    </SheetContent>
  </Sheet>;
}