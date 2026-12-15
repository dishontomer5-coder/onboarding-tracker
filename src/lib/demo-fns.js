import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { assertAdmin } from "@/lib/adminGuard.server";
import { getCaller } from "@/lib/actionCore.server";
import { applyReset, demoStatus, previewReset, saveBaseline } from "@/lib/demoReset.server";

// Demo reset (Admin page). Every call checks the caller from their own token and requires an admin.
async function admin(context) {
  const base44 = context.getBase44();
  const user = await getCaller(base44);
  assertAdmin(user);
  return { base44, user };
}

const generic = (fn) => fn().catch((error) => {
  if (error?.status) throw error;
  return { error: "Couldn't reach Monday.com or HubSpot. Nothing was changed." };
});

export const getDemoStatus = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const { base44 } = await admin(context);
    return { baseline: await demoStatus(base44) };
  });

export const saveDemoBaseline = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const { base44, user } = await admin(context);
    return generic(() => saveBaseline(base44, user));
  });

export const resetDemo = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ mode: z.enum(["preview", "apply"]) }))
  .handler(async ({ data, context }) => {
    const { base44, user } = await admin(context);
    if (data.mode === "preview") return generic(() => previewReset(base44));
    return applyReset(base44, user);
  });