import { createFileRoute } from "@tanstack/react-router";
import { requireUserRoute } from "@/lib/auth-middleware";
import { loadBoardSummary } from "@/lib/boardSummary";

// Read-only tool for the onboarding assistant: board summary from the synced entities, as the caller.
export const Route = createFileRoute("/api/agent/monday-board")({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      GET: async ({ context }) => Response.json(await loadBoardSummary(context.getBase44().entities, 200)),
    },
  },
});