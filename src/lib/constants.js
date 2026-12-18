import { format, parseISO } from "date-fns";

export const STAGES = ["Kickoff", "Account setup", "Site survey", "Installation", "Commissioning", "Live"];
export const PLAN_HEALTH = ["On track", "At risk", "Off track"];
export const TASK_STATUSES = ["Not started", "Working on it", "Stuck", "Done"];

const TONE = {
  "On track": "green",
  Adopting: "green",
  Done: "green",
  Live: "green",
  "At risk": "amber",
  Silent: "amber",
  "Working on it": "amber",
  "Off track": "red",
  Stuck: "red",
};

export const TONE_HEX = { green: "hsl(var(--success))", amber: "hsl(var(--warning))", red: "hsl(var(--danger))", gray: "hsl(var(--neutral))", blue: "hsl(var(--primary))" };

export function toneOf(value) {
  return TONE[value] ?? "gray";
}

export function formatDate(value) {
  if (!value) return "—";
  return format(parseISO(value), "MMM d, yyyy");
}

export function formatDateTime(value) {
  if (!value) return "—";
  return format(new Date(value), "MMM d, yyyy HH:mm");
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
export const formatUSD = (v) => (v == null ? "—" : usd.format(v));

export function todayISO() {
  return format(new Date(), "yyyy-MM-dd");
}

export function teamContext(user) {
  if (!user) return "";
  if (user.role === "admin" || user.role === "executive") return "All territories";
  if (user.role === "lead") return user.territory ? `${user.territory} territory` : "No territory assigned";
  return "My Ridgeline accounts";
}