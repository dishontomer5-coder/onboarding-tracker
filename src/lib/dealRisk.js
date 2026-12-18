import { formatUSD } from "@/lib/constants";

// Shared deal queries for the dashboard. They run as the signed-in user, so access rules decide which deals count.
export const BIG_DEAL = 100000;
export const STALE_DAYS = 14;
export const OPEN_DEALS = { in_hubspot: true, deal_is_closed: false };

const bigNoSe = (se) => ({ deal_amount: { $gt: BIG_DEAL }, se_email: se });

// At risk: ERP overdue amount, credit hold, Off track rollout, or no SE on a deal over $100,000.
export const AT_RISK = {
  ...OPEN_DEALS,
  $or: [
    { erp_overdue_amount: { $gt: 0 } },
    { erp_credit_hold: true },
    { has_rollout: true, plan_health: "Off track" },
    bigNoSe({ $exists: false }),
    bigNoSe(null),
    bigNoSe(""),
  ],
};

// Stalled: open deals whose newest call, meeting or note is older than 14 days, or that have none.
export function stalledQuery(now = Date.now()) {
  const cutoff = new Date(now - STALE_DAYS * 864e5).toISOString();
  return { ...OPEN_DEALS, $or: [{ last_activity_at: { $lt: cutoff } }, { last_activity_at: { $exists: false } }, { last_activity_at: null }] };
}

export function riskReasons(a) {
  const reasons = [];
  if (a.erp_overdue_amount > 0) reasons.push(`${formatUSD(a.erp_overdue_amount)} overdue in ERP`);
  if (a.erp_credit_hold) reasons.push("Credit hold");
  if (a.has_rollout && a.plan_health === "Off track") reasons.push("Rollout Off track");
  if (a.deal_amount > BIG_DEAL && !a.se_email) reasons.push("No SE on a deal over $100,000");
  return reasons;
}