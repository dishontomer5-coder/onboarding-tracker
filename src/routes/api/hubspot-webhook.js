import { createFileRoute } from "@tanstack/react-router";
import { requireUserRoute } from "@/lib/auth-middleware";
import { handleHubspotEvent } from "@/lib/hubspotWebhook.server";

// HubSpot live updates, called by the HubSpot Live Updates workflow (runs as an app admin) with one event.
// Everyone else is rejected.
export const Route = createFileRoute("/api/hubspot-webhook")({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      POST: async ({ request, context }) => {
        if (context.user.role !== "admin") return Response.json({ error: "Forbidden" }, { status: 403 });
        const body = await request.json().catch(() => null);
        return handleHubspotEvent(context.getBase44(), body?.data);
      },
    },
  },
});