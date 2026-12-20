import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { ACCOUNT_VIEWS } from '@/lib/accountViews';
import NewAccountDialog from '@/components/accounts/NewAccountDialog';
import ListHeader from '@/components/mobile/ListHeader';

export default function PhoneAccounts({children,q,view,sort,set}) {
  const totals = useQuery({queryKey:['accounts','phone-totals'],queryFn:()=>Promise.all([
    base44.entities.Account.count({}),base44.entities.Account.count(ACCOUNT_VIEWS.attention.query())
  ])});
  const sorts = [['name','Account name'],['renewal','Earliest close date'],['golive','Earliest go-live']];
  if(view) sorts.unshift(['default','Most urgent']);
  return <div className="-mx-4 -mt-6 bg-card">
    <ListHeader title="Accounts" extra={<NewAccountDialog size="icon"/>}
      summary={totals.isError ? <button onClick={()=>totals.refetch()}>Retry totals</button> : totals.data && <><strong>{totals.data[0]} accounts</strong> · {totals.data[1]} need attention</>}
      query={q} onSearch={q=>set({q:q||undefined})} sorts={sorts} sort={sort || (view?'default':'name')} onSort={sort=>set({sort:sort==='default'?undefined:sort})}
      filters={[[ '', 'All'],...Object.entries(ACCOUNT_VIEWS).map(([k,v])=>[k,v.label])]} active={view||''} onFilter={view=>set({view:view||undefined})}/>
    {children}
  </div>;
}