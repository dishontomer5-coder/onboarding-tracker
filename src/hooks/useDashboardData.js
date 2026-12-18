import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { todayISO } from "@/lib/constants";

const toRows = (res, key) =>
  (res?.rows ?? []).filter((r) => r[key]).map((r) => ({ label: r[key], count: r.count })).sort((a, b) => b.count - a.count);

// All reads run as the signed-in user, so access rules decide what each person sees.
async function loadDashboard() {
  const today = todayISO();
  const { Account, OnboardingTask } = base44.entities;
  const live = { is_archived: { $ne: true } }; // archived tasks are ignored everywhere
  const rollout = { has_rollout: true }; // accounts on the monday.com board
  const overdueQuery = { ...live, due_date: { $lt: today }, status: { $ne: "Done" } };
  const pastTargetQuery = { ...rollout, target_go_live: { $lt: today }, stage: { $ne: "Live" } };
  const openDeals = { in_hubspot: true, deal_is_closed: false };
  const bigNoSeQuery = { ...openDeals, deal_amount: { $gt: 100000 }, $or: [{ se_email: { $exists: false } }, { se_email: null }, { se_email: "" }] };
  // Counts come from count(); the lists show the first 50.
  const [inOnboarding, stages, health, risk, pastTarget, atRiskCount, pastTargetCount, overdueCount, overdue, blockers, pipeline, bigDeals, bigDealsCount] = await Promise.all([
    Account.count({ ...rollout, stage: { $ne: "Live" } }),
    Account.aggregate({ query: rollout, groupBy: "stage" }),
    Account.aggregate({ query: rollout, groupBy: "plan_health" }),
    Account.filter({ attention_flag: true }, { sort: "deal_close_date", limit: 50 }),
    Account.filter(pastTargetQuery, { sort: "target_go_live", limit: 50 }),
    Account.count({ attention_flag: true }),
    Account.count(pastTargetQuery),
    OnboardingTask.count(overdueQuery),
    OnboardingTask.aggregate({ query: overdueQuery, groupBy: "owner_email" }),
    OnboardingTask.aggregate({ query: { ...live, status: { $ne: "Done" }, blocker_type: { $exists: true } }, groupBy: "blocker_type" }),
    Account.aggregate({ query: openDeals, groupBy: "deal_stage", sum: ["deal_amount"] }),
    Account.filter(bigNoSeQuery, { sort: "-deal_amount", limit: 50 }),
    Account.count(bigNoSeQuery),
  ]);
  return {
    metrics: { inOnboarding, atRisk: atRiskCount, pastTarget: pastTargetCount, overdue: overdueCount },
    riskAccounts: risk.items,
    pastTarget: pastTarget.items,
    stages: toRows(stages, "stage"),
    health: toRows(health, "plan_health"),
    overdue: toRows(overdue, "owner_email"),
    blockers: toRows(blockers, "blocker_type"),
    pipeline: (pipeline?.rows ?? []).filter((r) => r.deal_stage).map((r) => ({ label: r.deal_stage, count: r.count, amount: r.sum_deal_amount ?? 0 })),
    bigDeals: bigDeals.items,
    bigDealsCount,
  };
}

const EMPTY = { metrics: {}, riskAccounts: [], pastTarget: [], stages: [], health: [], overdue: [], blockers: [], pipeline: [], bigDeals: [], bigDealsCount: 0 };

export function useDashboardData() {
  const query = useQuery({ queryKey: ["dashboard"], queryFn: loadDashboard });
  // Defaults first, so numbers loaded before a card existed never leave that card without data.
  return { data: { ...EMPTY, ...query.data }, loading: query.isPending, error: query.isLoadingError, retry: query.refetch };
}