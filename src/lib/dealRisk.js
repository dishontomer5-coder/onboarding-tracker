import { formatUSD } from "@/lib/constants";

// Shared deal queries for the dashboard and the Deals page. They run as the signed-in user, so access rules decide which deals count.
export const BIG_DEAL = 100000;
export const STALE_DAYS = 14;
export const OPEN_DEALS = { in_hubspot: true, deal_is_closed: false };

const bigNoSe = (se) => ({ deal_amount: { $gt: BIG_DEAL }, se_email: se });

// At risk: ERP overdue amount, credit hold, Off track rollout, or no SE on a deal over $100,000.
const RISK_CLAUSES = [
  { erp_overdue_amount: { $gt: 0 } },
  { erp_credit_hold: true },
  { has_rollout: true, plan_health: "Off track" },
  bigNoSe({ $exists: false }),
  bigNoSe(null),
  bigNoSe(""),
];
export const AT_RISK = { ...OPEN_DEALS, $or: RISK_CLAUSES };

// The exact opposite of RISK_CLAUSES, so the Deals page status filters never overlap.
const NOT_AT_RISK = [
  { $or: [{ erp_overdue_amount: { $lte: 0 } }, { erp_overdue_amount: { $exists: false } }, { erp_overdue_amount: null }] },
  { erp_credit_hold: { $ne: true } },
  { $or: [{ has_rollout: { $ne: true } }, { plan_health: { $ne: "Off track" } }] },
  { $or: [{ deal_amount: { $lte: BIG_DEAL } }, { deal_amount: { $exists: false } }, { deal_amount: null }, { se_email: { $exists: true, $nin: [null, ""] } }] },
];

const staleCutoff = (now) => new Date(now - STALE_DAYS * 864e5).toISOString();
const staleClauses = (cutoff) => [{ last_activity_at: { $lt: cutoff } }, { last_activity_at: { $exists: false } }, { last_activity_at: null }];

// Stalled: open deals whose newest call, meeting or note is older than 14 days, or that have none.
export function stalledQuery(now = Date.now()) {
  return { ...OPEN_DEALS, $or: staleClauses(staleCutoff(now)) };
}

export function riskReasons(a) {
  const reasons = [];
  if (a.erp_overdue_amount > 0) reasons.push(`${formatUSD(a.erp_overdue_amount)} overdue in ERP`);
  if (a.erp_credit_hold) reasons.push("Credit hold");
  if (a.has_rollout && a.plan_health === "Off track") reasons.push("Rollout Off track");
  if (a.deal_amount > BIG_DEAL && !a.se_email) reasons.push("No SE on a deal over $100,000");
  return reasons;
}

// Deals page: one status per deal. At risk wins over Stalled; On track is neither.
export const DEAL_STATUSES = { at_risk: "At risk", stalled: "Stalled", on_track: "On track" };
export const STATUS_TONE = { at_risk: "red", stalled: "amber", on_track: "green" };

export function dealStatus(a, now = Date.now()) {
  if (riskReasons(a).length) return "at_risk";
  const last = a.last_activity_at ? Date.parse(a.last_activity_at) : NaN;
  return !(last >= now - STALE_DAYS * 864e5) ? "stalled" : "on_track";
}

// $and clauses for a status filter, matching dealStatus().
export function statusClauses(status, now = Date.now()) {
  const cutoff = staleCutoff(now);
  if (status === "at_risk") return [{ $or: RISK_CLAUSES }];
  if (status === "stalled") return [...NOT_AT_RISK, { $or: staleClauses(cutoff) }];
  if (status === "on_track") return [...NOT_AT_RISK, { last_activity_at: { $gte: cutoff } }];
  return [];
}