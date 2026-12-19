// Shared by the UI (to show controls) and the server (to enforce them).
const same = (a, b) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

// Executives read every record in both territories, like admins (but get no admin pages or settings).
export const readsAll = (user) => user?.role === "admin" || user?.role === "executive";

// Leads act on their own territory; executives act as a lead of every territory.
export const leadsTerritory = (user, territory) =>
  user?.role === "executive" || (user?.role === "lead" && !!user.territory && territory === user.territory);

export const canDismiss = (user, account) => readsAll(user) || leadsTerritory(user, account.territory);

// Accounts and their tasks: admins, the account's CSM, AE or SE, a lead of the same territory, or an executive.
export function canEditRecord(user, record) {
  if (!user || !record || record.is_archived) return false;
  if (user.role === "admin") return true;
  return [record.csm_email, record.ae_email, record.se_email].some((e) => same(e, user.email)) || leadsTerritory(user, record.territory);
}

// Deal fields (stage, amount, close date): admins, the AE owner, a lead of the same territory, or an executive.
export function canEditDeal(user, account) {
  if (!user || !account) return false;
  if (user.role === "admin") return true;
  return same(account.ae_email, user.email) || leadsTerritory(user, account.territory);
}