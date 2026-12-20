import { useState } from 'react';
import { Check, ChevronLeft } from 'lucide-react';
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import ExecutiveHome from '@/components/mobile/ExecutiveHome';
import LeadHome from '@/components/mobile/LeadHome';
import RepHome from '@/components/mobile/RepHome';

const views = { executive: 'Executive (default)', West: 'Lead · West', East: 'Lead · East', rep: 'Rep' };

export default function AdminHome({user,onAsk,onLog}) {
  const [view,setView] = useState('executive');
  const [open,setOpen] = useState(false);
  return <>
    <div className="-mt-5 mb-3 flex items-center justify-between text-sm">
      <button className="-ml-1 flex items-center gap-1 font-medium text-primary" aria-haspopup="dialog" onClick={()=>setOpen(true)}><ChevronLeft size={18}/>Back to views</button>
      <span className="text-xs font-medium text-muted-foreground">{views[view]}</span>
    </div>
    {view==='executive' ? <ExecutiveHome user={user} onAsk={onAsk}/> : view==='rep' ? <RepHome user={user} onLog={onLog}/> : <LeadHome key={view} user={{...user,territory:view}} onAsk={onAsk}/>}
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent side="bottom" className="rounded-t-2xl bg-card pb-8">
        <SheetTitle>Home views</SheetTitle>
        <SheetDescription className="mb-3 mt-1">You stay signed in as admin. Rep shows your own assignments.</SheetDescription>
        {Object.entries(views).map(([id,label])=><button key={id} aria-pressed={view===id} className="flex min-h-12 w-full items-center justify-between border-t text-sm font-medium aria-pressed:text-primary" onClick={()=>{setView(id);setOpen(false);window.scrollTo(0,0)}}>{label}{view===id && <Check size={18}/>}</button>)}
      </SheetContent>
    </Sheet>
  </>;
}