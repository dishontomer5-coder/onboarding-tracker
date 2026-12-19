import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { base44 } from '@/api/base44Client';
import { AT_RISK, OPEN_DEALS } from '@/lib/dealRisk';

export function closingMonth() {
  const now = new Date();
  return { $gte: format(now,'yyyy-MM-01'), $lt: format(new Date(now.getFullYear(),now.getMonth()+1,1),'yyyy-MM-dd') };
}

const summarize = ({rows}) => rows.reduce((sum,row) => ({
  count: sum.count + row.count, amount: sum.amount + (row.sum_deal_amount ?? 0)
}), {count:0,amount:0});

export default function useExecutivePipeline(user) {
  const month = closingMonth();
  return useQuery({
    queryKey:['accounts','executive-pipeline',user.id,user.role,month.$gte],
    queryFn: async () => {
      const { Account } = base44.entities;
      const totals = query => Account.aggregate({query,groupBy:'territory',sum:['deal_amount']});
      const [open,risk,closing,top] = await Promise.all([
        totals(OPEN_DEALS), totals(AT_RISK), totals({...OPEN_DEALS,deal_close_date:month}),
        Account.filter(AT_RISK,{sort:'-deal_amount',limit:3})
      ]);
      return {metrics:[open,risk,closing].map(summarize), top:top.items,
        regions:Object.fromEntries(open.rows.map(row=>[row.territory,row.sum_deal_amount]))};
    }
  });
}