import { ExternalLink, RefreshCw } from "lucide-react";

const BTN = "flex h-8 items-center gap-1.5 rounded-md border border-border px-2.5 text-xs font-medium text-muted-foreground hover:bg-[#F1F5F9] disabled:opacity-50";
export const MONDAY_BOARD_URL = "https://wix.monday.com/boards/18441069410";

export default function MondayBoardActions({ isAdmin, onRefresh, refreshing }) {
  return (
    <div className="flex shrink-0 items-center gap-2">
      <a href={MONDAY_BOARD_URL} target="_blank" rel="noopener noreferrer" className={BTN}>
        <ExternalLink className="h-3.5 w-3.5" />
        Open in Monday.com
      </a>
      {isAdmin && (
        <button type="button" onClick={onRefresh} disabled={refreshing} className={BTN}>
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          {refreshing ? "Syncing…" : "Refresh"}
        </button>
      )}
    </div>
  );
}