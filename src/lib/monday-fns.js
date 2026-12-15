import { createServerFn } from "@tanstack/react-start";
import { setResponseStatus } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { assertAdmin } from "@/lib/adminGuard.server";
import { fetchBoard, getBoardConfig } from "@/lib/monday.server";
import { runMondaySync } from "@/lib/mondaySync.server";

// "Data as of": only the finish time of the last successful sync (SyncRun itself stays admin-only).
// Any signed-in app user may call it; anonymous callers get a generic 401.
export const getLastSyncTime = createServerFn({ method: "GET" })
  .handler(async ({ context }) => {
    const base44 = context.getBase44();
    const user = await base44.auth.me().catch((error) => {
      if (error?.status === 401 || error?.status === 403) return null;
      throw error;
    });
    if (!user) {
      setResponseStatus(401);
      throw Object.assign(new Error("Unauthorized"), { status: 401, code: "UNAUTHORIZED" });
    }
    const page = await base44.asServiceRole.entities.SyncRun.filter(
      { source: "monday", status: "success" },
      { sort: "-finished_at", limit: 1 },
    );
    return { finished_at: page.items[0]?.finished_at ?? null };
  });

// "Sync Monday.com now" on the Admin page. Returns only our own SyncRun record, never monday.com's error text.
export const runMondaySyncNow = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    assertAdmin(context.user);
    const { ok, run } = await runMondaySync(context.getBase44());
    return { ok, run };
  });

export const getMondayConfig = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    assertAdmin(context.user);
    return getBoardConfig(context.getBase44());
  });

export const saveMondayBoard = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ board_id: z.string().trim().regex(/^\d{1,20}$/, "Board ID must be digits only") }))
  .handler(async ({ data, context }) => {
    assertAdmin(context.user);
    let board;
    try {
      board = await fetchBoard(data.board_id);
    } catch (error) {
      return { error: error.message };
    }
    const base44 = context.getBase44();
    const existing = await getBoardConfig(base44);
    const record = { board_id: data.board_id, board_name: board.name };
    if (existing) await base44.entities.MondayBoardConfig.update(existing.id, record);
    else await base44.entities.MondayBoardConfig.create(record);
    return { board_name: board.name, items: board.items.length };
  });