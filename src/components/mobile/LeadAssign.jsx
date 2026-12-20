import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { EmptyRow, ErrorState, LoadingRows } from '@/components/ui-kit/Panel';
import { getPeopleNames } from '@/lib/people-fns';
import { personName } from '@/lib/people';
import { updateOwners } from '@/lib/activity-fns';
import useAccountAction from '@/hooks/useAccountAction';
import { leadsTerritory } from '@/lib/permissions';

export default function LeadAssign({user,account,close}) {
  const permitted = user.role==='admin' || leadsTerritory(user,account.territory);
  const load = useServerFn(getPeopleNames);
  const people = useQuery({queryKey:['accounts','lead-assignees',user.id,user.territory],enabled:permitted,queryFn:()=>load()});
  const save = useAccountAction(updateOwners,'SE saved in HubSpot');
  if(!permitted) return null;
  return <Sheet open onOpenChange={open=>{if(!open && !save.isPending) close()}}>
    <SheetContent side="bottom" className="max-h-[80dvh] overflow-y-auto rounded-t-2xl bg-card pb-8">
      <SheetTitle className="pr-8">Assign SE · {account.account_name}</SheetTitle>
      <SheetDescription className="my-3">Tap a name to assign this account in HubSpot.</SheetDescription>
      {people.isPending ? <LoadingRows/> : people.isError ? <ErrorState onRetry={()=>people.refetch()}/> : !people.data.assignable.length ? <EmptyRow>No SEs available.</EmptyRow> : people.data.assignable.map(email=>
        <button key={email} disabled={save.isPending} className="w-full border-t py-3 text-left font-medium text-primary disabled:opacity-60" onClick={()=>save.mutate({id:account.id,se_email:email},{onSuccess:r=>{if(!r?.error) close()}})}>
          {personName(email,user,people.data.names)}{save.isPending && save.variables.se_email===email && ' · Saving…'}
        </button>)}
    </SheetContent>
  </Sheet>;
}