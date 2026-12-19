import { closingMonth } from '@/hooks/useExecutivePipeline';
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { base44 } from "@/api/base44Client";
import { getPipelineStageOrder } from "@/lib/deal-fns";
import { AT_RISK, OPEN_DEALS, statusClauses } from "@/lib/dealRisk";

// Every read runs as the signed-in user, so access rules decide which deals each person sees.
// Keys start with "accounts" so they refresh after a note or an SE change.
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const contains = (s) => ({ $regex: escapeRegex(s), $options: "i" });
const total = (res) => (res?.rows ?? []).reduce((t, r) => ({ count: t.count + r.count, amount: t.amount + (r.sum_deal_amount ?? 0) }), { count: 0, amount: 0 });

export function useDealSummary() {
  const loadOrder = useServerFn(getPipelineStageOrder);
  const orderQ = useQuery({ queryKey: ["pipeline-stage-order"], queryFn: () => loadOrder(), staleTime: 60 * 60 * 1000, retry: false });
  const q = useQuery({
    queryKey: ["accounts", "deals-summary"],
    queryFn: async () => {
      const { Account } = base44.entities;
      const [open, risk] = await Promise.all([
        Account.aggregate({ query: OPEN_DEALS, groupBy: "deal_stage", sum: ["deal_amount"] }),
        Account.aggregate({ query: AT_RISK, groupBy: "deal_stage", sum: ["deal_amount"] }),
      ]);
      const rows = (open?.rows ?? []).map((r) => ({ label: r.deal_stage, count: r.count, amount: r.sum_deal_amount ?? 0 }));
      return { rows, risk: total(risk) };
    },
  });
  // Stage filter options in HubSpot's board order; unknown stages go last.
  const labels = orderQ.data?.labels ?? [];
  const pos = (s) => (labels.includes(s) ? labels.indexOf(s) : Infinity);
  const stages = (q.data?.rows ?? []).map((r) => r.label).filter(Boolean).sort((a, b) => pos(a) - pos(b));
  return { rows: q.data?.rows ?? [], risk: q.data?.risk ?? { count: 0, amount: 0 }, stages, loading: q.isPending, error: q.isError, retry: q.refetch };
}

export function useDeals({ status, stage, q }) {
  const month = status === 'closing_month' ? closingMonth() : null;
  return useInfiniteQuery({
    queryKey: ["accounts", "deals", status ?? "all", stage ?? "", q ?? "", month?.$gte],
    queryFn: ({ pageParam }) => {
      const and = statusClauses(status);
      if (month) and.push({deal_close_date:month});
      if (q) and.push({ $or: [{ deal_name: contains(q) }, { account_name: contains(q) }] });
      const query = { ...OPEN_DEALS, ...(stage ? { deal_stage: stage } : {}), ...(and.length ? { $and: and } : {}) };
      return base44.entities.Account.filter(query, { sort: "-deal_amount", limit: 30, cursor: pageParam });
    },
    initialPageParam: undefined,
    getNextPageParam: (last) => (last.has_more ? last.next_cursor : undefined),
  });
}