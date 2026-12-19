import { todayISO } from "@/lib/constants";

// Filtered account lists behind every number on the dashboard. The rules match the counts
// in useDashboardData and boardSummary, so a card that says 5 opens a list of the same 5.
// "overdue" lists tasks rather than accounts, so it has no account query.
export const ACCOUNT_VIEWS = {
  attention: {
    label: "Needs attention",
    explain:
      "Flagged when the deal closes within 90 days and the rollout is At risk, Off track or past its go-live date, or when a signed customer has no rollout yet. Also includes Closed Won accounts without a CSM, On track rollouts with overdue tasks, credit holds and overdue balances. Open an account to see its tasks and timeline, add a task or log a note.",
    query: () => ({ attention_flag: true }),
    sort: "deal_close_date",
  },
  onboarding: {
    label: "In onboarding",
    explain: "Accounts with a Monday.com rollout that isn't live yet.",
    query: () => ({ has_rollout: true, stage: { $ne: "Live" } }),
    sort: "target_go_live",
  },
  golive: {
    label: "Go-live missed",
    explain: "Rollouts whose target go-live date has passed and that aren't live yet. Agree a new date with the customer, or move the stage if it went live.",
    query: () => ({ has_rollout: true, target_go_live: { $lt: todayISO() }, stage: { $ne: "Live" } }),
    sort: "target_go_live",
  },
  overdue: {
    label: "Overdue tasks",
    explain: "Open onboarding tasks past their due date, grouped by account. Open an account to update a task's status or due date.",
  },
  rollouts: {
    label: "All rollouts",
    explain: "Every account with a Monday.com rollout.",
    query: () => ({ has_rollout: true }),
    sort: "account_name",
  },
  live: {
    label: "Live",
    explain: "Rollouts that have gone live.",
    query: () => ({ has_rollout: true, stage: "Live" }),
    sort: "account_name",
  },
};

// The views offered as filter chips on the accounts page (the others are reached from the Monday card).
export const CHIP_VIEWS = ["attention", "onboarding", "golive", "overdue"];

export const overdueTaskQuery = () => ({ is_archived: { $ne: true }, due_date: { $lt: todayISO() }, status: { $ne: "Done" } });

// Overdue tasks grouped under the account they belong to (tasks point at the account's Monday item).
export async function loadOverdueByAccount(entities) {
  const tasks = await entities.OnboardingTask.filter(overdueTaskQuery(), { sort: "due_date", limit: 200 });
  const byItem = new Map();
  for (const t of tasks.items) {
    if (!t.account_monday_item_id) continue;
    if (!byItem.has(t.account_monday_item_id)) byItem.set(t.account_monday_item_id, []);
    byItem.get(t.account_monday_item_id).push(t);
  }
  if (byItem.size === 0) return [];
  const accounts = await entities.Account.filter({ monday_item_id: { $in: [...byItem.keys()] } }, { limit: 200 });
  return accounts.items
    .map((a) => ({ account: a, tasks: byItem.get(a.monday_item_id) ?? [] }))
    .filter((g) => g.tasks.length > 0)
    .sort((x, y) => y.tasks.length - x.tasks.length || x.account.account_name.localeCompare(y.account.account_name));
}