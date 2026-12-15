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
  const [inOnboarding, stages, health, risk, pastTarget, overdueCount, overdue, blockers] = await Promise.all([
    Account.count({ ...rollout, stage: { $ne: "Live" } }),
    Account.aggregate({ query: rollout, groupBy: "stage" }),
    Account.aggregate({ query: rollout, groupBy: "plan_health" }),
    Account.filter({ attention_flag: true }, { sort: "deal_close_date", limit: 50 }),
    Account.filter({ ...rollout, target_go_live: { $lt: today }, stage: { $ne: "Live" } }, { sort: "target_go_live", limit: 50 }),
    OnboardingTask.count(overdueQuery),
    OnboardingTask.aggregate({ query: overdueQuery, groupBy: "owner_email" }),
    OnboardingTask.aggregate({ query: { ...live, status: { $ne: "Done" }, blocker_type: { $exists: true } }, groupBy: "blocker_type" }),
  ]);
  return {
    metrics: { inOnboarding, atRisk: risk.items.length, pastTarget: pastTarget.items.length, overdue: overdueCount },
    riskAccounts: risk.items,
    pastTarget: pastTarget.items,
    stages: toRows(stages, "stage"),
    health: toRows(health, "plan_health"),
    overdue: toRows(overdue, "owner_email"),
    blockers: toRows(blockers, "blocker_type"),
  };
}

const EMPTY = { metrics: {}, riskAccounts: [], pastTarget: [], stages: [], health: [], overdue: [], blockers: [] };

export function useDashboardData() {
  const query = useQuery({ queryKey: ["dashboard"], queryFn: loadDashboard });
  return { data: query.data ?? EMPTY, loading: query.isPending };
}