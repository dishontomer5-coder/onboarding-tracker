import { createServerFn } from "@tanstack/react-start";
import { requireUser } from "@/lib/auth-middleware";
import { assertAdmin } from "@/lib/adminGuard.server";
import { runHubspotSync } from "@/lib/hubspotSync.server";

// "Sync HubSpot now" on the Admin page. Returns only our own SyncRun record, never HubSpot's error text.
export const runHubspotSyncNow = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    assertAdmin(context.user);
    const { ok, run } = await runHubspotSync(context.getBase44());
    return { ok, run };
  });