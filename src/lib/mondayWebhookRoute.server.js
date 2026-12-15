import { waitUntil } from "base44:runtime";
import { processMondayEvent, secretMatches } from "@/lib/mondayWebhook.server";

export async function handleMondayWebhook({ request, secret, context }) {
  if (!secretMatches(secret)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return Response.json({ ok: false }, { status: 400 });
  // Monday.com's handshake when the webhook is created.
  if (typeof body.challenge === "string") return Response.json({ challenge: body.challenge.slice(0, 500) });

  const event = body.event ?? {};
  const deliveryId = String(event.triggerUuid ?? event.originalTriggerUuid ?? "").slice(0, 100);
  if (!deliveryId) return Response.json({ ok: true });

  const base44 = context.getBase44();
  const db = base44.asServiceRole.entities;
  // Each delivery is recorded once; repeats of the same delivery are ignored.
  if (await db.WebhookEvent.count({ provider: "monday", delivery_id: deliveryId })) return Response.json({ ok: true, duplicate: true });
  const record = await db.WebhookEvent.create({
    provider: "monday", delivery_id: deliveryId, event_type: String(event.type ?? "unknown").slice(0, 60), status: "received", received_at: new Date().toISOString(),
  });
  waitUntil(
    processMondayEvent(base44, event)
      .catch(() => "failed")
      .then((status) => db.WebhookEvent.update(record.id, { status })),
  );
  return Response.json({ ok: true });
}