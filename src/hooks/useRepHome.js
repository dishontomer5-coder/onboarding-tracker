import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { todayISO } from '@/lib/constants';
import { OPEN_DEALS } from '@/lib/dealRisk';

export default function useRepHome(user) {
  const today = todayISO();
  const email = user.email?.trim().toLowerCase();
  return useQuery({
    queryKey:['accounts','rep-home',user.id,email,today],
    enabled:['user','admin'].includes(user.role) && !!email,
    queryFn:async()=>{
      const {Account,OnboardingTask} = base44.entities;
      const mine = {$or:[{ae_email:email},{se_email:email},{csm_email:email}]};
      const open = {...OPEN_DEALS,...mine};
      const [tasks,summary,deals] = await Promise.all([
        OnboardingTask.filter({...mine,owner_email:email,is_archived:{$ne:true},status:{$ne:'Done'},due_date:{$gt:'', $lte:today}}, {sort:'due_date',limit:5}),
        Account.aggregate({query:open,groupBy:'deal_is_closed',sum:['deal_amount']}),
        Account.filter({...open,deal_close_date:{$gte:today}},{sort:'deal_close_date',limit:3})
      ]);
      const ids = [...new Set(tasks.items.map(t=>t.account_monday_item_id).filter(Boolean))];
      const accounts = ids.length ? await Account.filter({...mine,monday_item_id:{$in:ids}},{limit:5}) : {items:[]};
      const names = new Map(accounts.items.map(a=>[a.monday_item_id,a.account_name]));
      return {today,tasks:tasks.items,names,deals:deals.items,amount:summary.rows[0]?.sum_deal_amount ?? 0};
    }
  });
}