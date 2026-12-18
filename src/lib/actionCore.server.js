import { setResponseStatus } from "@tanstack/react-start/server";

// Shared steps for every write-back action.

export function fail(status, message) {
  setResponseStatus(status);
  throw Object.assign(new Error(message), { status });
}

// The caller, from their own token. Anonymous callers get a generic 401.
export async function getCaller(base44) {
  const user = await base44.auth.me().catch((error) => {
    if (error?.status === 401 || error?.status === 403) return null;
    throw error;
  });
  if (!user) fail(401, "Unauthorized");
  return user;
}

// Read the record as the caller, so the entity's read rule decides whether it exists for them.
export async function loadAsCaller(base44, entity, id) {
  return base44.entities[entity].get(id).catch((error) => {
    if (error?.status === 404) fail(404, "Record not found");
    throw error;
  });
}

const NAMES = { hubspot: "HubSpot", monday: "Monday.com" };

// Runs the upstream write. Any failure becomes a short generic message; upstream text never reaches the user.
export async function upstream(system, fn) {
  try {
    return { value: await fn() };
  } catch {
    return { error: `Couldn't save to ${NAMES[system]}. Nothing was changed.` };
  }
}

export const ownerFields = (a) => ({ csm_email: a.csm_email ?? null, ae_email: a.ae_email ?? null, se_email: a.se_email ?? null, territory: a.territory ?? null });
const str = (v) => (v == null ? "" : String(v));

export function logChange(db, user, { account, record = account, record_type = "Account", field, old_value, new_value, target }) {
  return db.ChangeLog.create({
    record_type,
    record_id: record.id,
    record_name: record.account_name ?? record.title ?? "",
    account_id: account.id,
    monday_item_id: record.monday_item_id ?? null,
    field,
    old_value: str(old_value),
    new_value: str(new_value),
    target_system: target,
    changed_by_email: user.email,
    changed_by_name: user.full_name ?? "",
    changed_at: new Date().toISOString(),
    ...ownerFields(account),
  });
}

export const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);