import { Link } from "@tanstack/react-router";
import { KanbanSquare, RefreshCw } from "lucide-react";

const BTN = "flex h-8 items-center gap-1.5 rounded-md border border-border px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted disabled:opacity-50";

// The board lives in the app: no reason to open Monday.com.
export default function MondayBoardActions({ isAdmin, onRefresh, refreshing }) {
  return (
    <div className="flex shrink-0 items-center gap-2">
      <Link to="/boards" className={BTN}>
        <KanbanSquare className="h-3.5 w-3.5" />
        Open board
      </Link>
      {isAdmin && (
        <button type="button" onClick={onRefresh} disabled={refreshing} className={BTN}>
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          {refreshing ? "Syncing…" : "Refresh"}
        </button>
      )}
    </div>
  );
}
