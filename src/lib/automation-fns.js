import { APP_URL } from "@/lib/automationCore.server";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { assertAdmin } from "@/lib/adminGuard.server";
import { runOverdueDigest } from "@/lib/overdueDigest.server";
import { WEBHOOK_EVENTS, WEBHOOK_PATH, createBoardWebhook, deleteBoardWebhook, listBoardWebhooks, webhookSecret } from "@/lib/mondayWebhook.server";

export const setRuleEnabled = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string().max(64), enabled: z.boolean() }))
  .handler(async ({ data, context }) => {
    assertAdmin(context.user);
    await context.getBase44().entities.AutomationRule.update(data.id, { enabled: data.enabled });
    return { ok: true };
  });

export const runOverdueDigestNow = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    assertAdmin(context.user);
    return runOverdueDigest(context.getBase44());
  });

// Status of our webhooks on the board. Never returns the webhook URL or its secret.
async function liveStatus(base44) {
  const db = base44.asServiceRole.entities;
  const [ours, last] = await Promise.all([
    db.MondayWebhook.filter({}, { limit: 20 }),
    db.WebhookEvent.filter({ provider: "monday" }, { sort: "-received_at", limit: 1 }),
  ]);
  let onBoard = null;
  try {
    onBoard = new Set((await listBoardWebhooks()).map((w) => w.id));
  } catch {
    onBoard = null;
  }
  return {
    secret_set: !!webhookSecret(),
    hooks: WEBHOOK_EVENTS.map((event) => {
      const hook = ours.items.find((h) => h.event === event);
      const state = !hook ? "not set up" : onBoard === null ? "unknown" : onBoard.has(hook.webhook_id) ? "active" : "missing on Monday.com";
      return { event, state, host: hook?.url_host ?? null, webhook_id: hook?.webhook_id ?? null, created_at: hook?.created_at ?? null };
    }),
    last_delivery_at: last.items[0]?.received_at ?? null,
  };
}

export const getLiveUpdatesStatus = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    assertAdmin(context.user);
    return liveStatus(context.getBase44());
  });

// Registers (or re-registers) our webhooks on board 18441069410, pointing at the host the admin is using.
export const enableLiveUpdates = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    assertAdmin(context.user);
    const secret = webhookSecret();
    if (!secret) return { error: "The webhook secret isn't set yet." };
    const base44 = context.getBase44();
    const db = base44.asServiceRole.entities;
    const origin = new URL(getRequest().url).origin;
    if (!origin.startsWith("https://")) return { error: "Live updates need a secure (https) address." };
    if (origin !== new URL(APP_URL).origin) return { error: "Turn on live updates from the published app, not the editor preview." };
    // Create the new webhooks first; remove the old ones only once every new one exists,
    // so a failure part-way never leaves the board with no live updates.
    const old = (await db.MondayWebhook.filter({}, { limit: 50 })).items;
    const created = [];
    try {
      for (const event of WEBHOOK_EVENTS) {
        created.push({ webhook_id: await createBoardWebhook(`${origin}${WEBHOOK_PATH}${secret}`, event), event });
      }
    } catch {
      for (const c of created) await deleteBoardWebhook(c.webhook_id).catch(() => {});
      return { error: "Couldn't set up live updates on Monday.com. The existing ones were kept." };
    }
    try {
      const now = new Date().toISOString();
      for (const c of created) await db.MondayWebhook.create({ ...c, url_host: new URL(origin).host, created_at: now });
      const onBoard = new Set((await listBoardWebhooks()).map((w) => w.id));
      for (const h of old) {
        if (onBoard.has(h.webhook_id)) await deleteBoardWebhook(h.webhook_id).catch(() => {});
        await db.MondayWebhook.delete(h.id);
      }
    } catch {
      return { error: "Live updates were set up, but some old ones couldn't be removed." };
    }
    return liveStatus(base44);
  });