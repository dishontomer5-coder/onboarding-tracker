import { PLAN_HEALTH, STAGES, TONE_HEX, todayISO } from "@/lib/constants";

const HEALTH_COLOR = { "On track": TONE_HEX.green, "At risk": TONE_HEX.amber, "Off track": TONE_HEX.red };
const countsFor = (labels, rows, field) =>
  labels.map((label) => ({ label, count: rows.find((r) => r[field] === label)?.count ?? 0, color: HEALTH_COLOR[label] }));

// Board summary built only from Account / OnboardingTask records. Pass the entities of a client acting
// as the signed-in user, so row-level security decides what each person sees.
export async function loadBoardSummary(entities, itemLimit = 10) {
  const today = todayISO();
  const active = { has_rollout: true }; // accounts on the monday.com board
  const [rollouts, live, pastGoLive, overdueTasks, stages, health, recent] = await Promise.all([
    entities.Account.count(active),
    entities.Account.count({ ...active, stage: "Live" }),
    entities.Account.count({ ...active, target_go_live: { $lt: today }, stage: { $ne: "Live" } }),
    entities.OnboardingTask.count({ is_archived: { $ne: true }, due_date: { $lt: today }, status: { $ne: "Done" } }),
    entities.Account.aggregate({ query: active, groupBy: "stage" }),
    entities.Account.aggregate({ query: active, groupBy: "plan_health" }),
    entities.Account.filter(active, { sort: "-updated_date", limit: itemLimit }),
  ]);
  return {
    metrics: { rollouts, live, pastGoLive, overdueTasks },
    stages: countsFor(STAGES, stages.rows, "stage"),
    health: countsFor(PLAN_HEALTH, health.rows, "plan_health"),
    items: recent.items.map((a) => ({
      id: a.id,
      name: a.account_name,
      stage: a.stage ?? null,
      target_go_live: a.target_go_live ?? null,
      plan_health: a.plan_health ?? null,
      updated_at: a.updated_date,
    })),
  };
}