import { setResponseStatus } from "@tanstack/react-start/server";

export const ROLES = ["admin", "lead", "user"];
export const TEAMS = ["East", "West"];

// Invited people who haven't signed in yet.
export const isPending = (u) => u.is_verified === false;

// Mirrors the Account read rule: admin sees all; CSM/AE/SE by email; a lead also sees their team.
// One $or query, so an account visible for several reasons is counted once.
export function countVisible(sr, { email, role, team }) {
  if (role === "admin") return sr.entities.Account.count({});
  const or = email ? [{ csm_email: email }, { ae_email: email }, { se_email: email }] : [];
  if (role === "lead" && team) or.push({ team });
  return or.length ? sr.entities.Account.count({ $or: or }) : Promise.resolve(0);
}

export function reject(message, status = 400) {
  setResponseStatus(status);
  throw Object.assign(new Error(message), { status });
}

const activeUsers = async (sr) => (await sr.entities.User.list()).filter((u) => !u.is_service);

// Validates one role/team change and computes the real before/after account counts.
export async function planChange(context, { userId, field, value }) {
  const me = context.user;
  const target = await context.getBase44().entities.User.get(userId); // read as the admin caller first
  const sr = context.getBase44().asServiceRole;
  if (isPending(target)) reject("Pending invites can't be edited here.");
  if (field === "role" && !ROLES.includes(value)) reject("Unknown role.");
  if (field === "team" && value !== "" && !TEAMS.includes(value)) reject("Unknown team.");
  if (field === "role" && target.id === me.id) reject("You can't change your own role.");
  const current = { email: target.email, role: target.role || "user", team: target.team || "" };
  if (current[field] === value) reject("Nothing to change.");
  if (field === "role" && current.role === "admin" && value !== "admin") {
    const admins = (await activeUsers(sr)).filter((u) => u.role === "admin" && !isPending(u));
    if (admins.length <= 1) reject("This is the last admin, so their role can't be changed.");
  }
  const next = { ...current, [field]: value };
  const [before, after] = await Promise.all([countVisible(sr, current), countVisible(sr, next)]);
  const warnings = next.role === "lead" && !next.team ? ["A lead with no team only sees their own accounts."] : [];
  return { target, sr, oldValue: current[field], before, after, warnings };
}

export { activeUsers };