// Who may edit an account (or its tasks): admins, the owning CSM, or a lead of the account's team.
// Used by the UI to show controls and by the server to enforce it.
export function canEditRecord(user, record) {
  if (!user || !record || record.is_archived || record.has_rollout === false || !record.monday_item_id) return false;
  if (user.role === "admin") return true;
  if (record.csm_email && record.csm_email === user.email?.toLowerCase()) return true;
  return user.role === "lead" && !!user.team && record.team === user.team;
}