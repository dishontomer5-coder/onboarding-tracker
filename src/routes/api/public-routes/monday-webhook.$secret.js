import { createFileRoute } from "@tanstack/react-router";
import { handleMondayWebhook } from "@/lib/mondayWebhookRoute.server";

// Monday.com webhook receiver (R4). The unguessable path secret is the caller check; it is never logged or returned.
export const Route = createFileRoute("/api/public-routes/monday-webhook/$secret")({
  server: {
    handlers: {
      POST: ({ request, params, context }) => handleMondayWebhook({ request, secret: params.secret, context }),
    },
  },
});