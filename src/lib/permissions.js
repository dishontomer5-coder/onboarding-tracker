// Shared by the UI (to show controls) and the server (to enforce them).
const same = (a, b) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
const isLeadOf = (user, record) => user.role === "lead" && !!user.territory && record.territory === user.territory;

// Accounts and their tasks: admins, the account's CSM, AE or SE, or a lead of the same territory.
export function canEditRecord(user, record) {
  if (!user || !record || record.is_archived) return false;
  if (user.role === "admin") return true;
  return [record.csm_email, record.ae_email, record.se_email].some((e) => same(e, user.email)) || isLeadOf(user, record);
}

// Deal fields (stage, amount, close date): admins, the AE owner, or a lead of the same territory.
export function canEditDeal(user, account) {
  if (!user || !account) return false;
  if (user.role === "admin") return true;
  return same(account.ae_email, user.email) || isLeadOf(user, account);
}