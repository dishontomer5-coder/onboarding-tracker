import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { assertAdmin } from "@/lib/adminGuard.server";
import { linkErpAction, runErpSync } from "@/lib/erpSync.server";

// "Sync now" for the ERP sync on the Admin page. Returns only our own SyncRun record.
export const runErpSyncNow = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    assertAdmin(context.user);
    const { ok, run } = await runErpSync(context.getBase44());
    return { ok, run };
  });

// Needs matching: an admin links an ERP row to an account by hand, or removes that link (account_id null).
export const linkErpAccount = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ erp_id: z.string().max(64), account_id: z.string().max(64).nullable() }))
  .handler(async ({ data, context }) => {
    assertAdmin(context.user);
    return linkErpAction(context.getBase44(), data.erp_id, data.account_id);
  });