import { createFileRoute } from "@tanstack/react-router";
import { requireUserRoute } from "@/lib/auth-middleware";
import { loadBoardSummary } from "@/lib/monday.server";

// Read-only tool for the onboarding assistant: the connected Monday.com board's summary and items.
export const Route = createFileRoute("/api/agent/monday-board")({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      GET: async ({ context }) => Response.json(await loadBoardSummary(context.getBase44(), 200)),
    },
  },
});