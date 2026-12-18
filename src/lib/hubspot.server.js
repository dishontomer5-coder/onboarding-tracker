import { SyncError, sleep } from "@/lib/syncUtils.server";

// The only HubSpot portal this app may write to.
export const HUBSPOT_PORTAL_ID = "149994121";
const BASE = "https://api.hubapi.com";
const MAX_RETRIES = 3;

// Returns hs(path, { method, body }) using the app's shared HubSpot connection.
export async function hubspotClient(base44) {
  let token;
  try {
    token = (await base44.asServiceRole.connectors.getConnection("hubspot")).accessToken;
  } catch {
    throw new SyncError("HubSpot is not connected");
  }
  return async (path, { method = "GET", body } = {}) => {
    for (let attempt = 0; ; attempt++) {
      const res = await fetch(BASE + path, {
        method,
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      if (res.status === 401 || res.status === 403) throw new SyncError("HubSpot rejected the connection");
      if (res.status === 429) {
        if (attempt >= MAX_RETRIES) throw new SyncError("HubSpot rate limit: retries exhausted");
        const seconds = Number(res.headers.get("retry-after")) || 2 * (attempt + 1);
        await sleep(Math.min(seconds, 30) * 1000);
        continue;
      }
      if (!res.ok) throw Object.assign(new SyncError(`HubSpot request failed (HTTP ${res.status})`), { status: res.status });
      return res.status === 204 ? null : res.json();
    }
  };
}

// Same client, but only after confirming the connection belongs to the approved portal.
export async function hubspotWriter(base44) {
  const hs = await hubspotClient(base44);
  const info = await hs("/account-info/v3/details");
  if (String(info?.portalId) !== HUBSPOT_PORTAL_ID) throw new SyncError("HubSpot connection is not the approved portal");
  return hs;
}