import { useQuery, useInfiniteQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { AT_RISK, OPEN_DEALS, BIG_DEAL } from '@/lib/dealRisk';

const scopes = {
  open: OPEN_DEALS,
  risk: AT_RISK,
  onboarding: { has_rollout:true, plan_health:'Off track' },
  missing: {...OPEN_DEALS,deal_amount:{$gt:BIG_DEAL},$or:[{se_email:{$exists:false}},{se_email:null},{se_email:''}]},
};
const scoped = (user,key) => ({...scopes[key], territory:user.territory});
const allowed = user => ['lead','admin'].includes(user.role) && !!user.territory?.trim();

export function useLeadPipeline(user) {
  return useQuery({
    queryKey:['accounts','lead-home',user.id,user.territory], enabled:allowed(user),
    queryFn:async()=>{
      const {Account} = base44.entities;
      const total = async key => {
        const {rows} = await Account.aggregate({query:scoped(user,key),groupBy:'territory',sum:['deal_amount']});
        return {amount:rows[0]?.sum_deal_amount ?? 0,count:rows[0]?.count ?? 0};
      };
      const [open,risk,stalled,onboarding] = await Promise.all([
        total('open'),total('risk'),Account.filter(scoped(user,'open'),{sort:'last_activity_at',limit:3}),
        Account.count(scoped(user,'onboarding'))
      ]);
      return {open,risk,stalled:stalled.items,onboarding};
    }
  });
}

export function useLeadList(user,key) {
  return useInfiniteQuery({
    queryKey:['accounts','lead-list',user.id,user.territory,key],enabled:allowed(user),initialPageParam:undefined,
    queryFn:({pageParam})=>base44.entities.Account.filter(scoped(user,key),{
      sort:key==='onboarding'?'target_go_live':'-deal_amount',limit:key==='missing'?5:30,cursor:pageParam
    }),
    getNextPageParam:page=>page.has_more?page.next_cursor:undefined
  });
}