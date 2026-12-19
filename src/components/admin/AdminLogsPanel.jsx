import { useState } from "react";
import AdminTable from "@/components/admin/AdminTable";
import { ADMIN_LOGS } from "@/components/admin/adminLogs";
import { cn } from "@/lib/utils";

// Change log, sync runs and webhook events in one panel, switched with toggle buttons.
export default function AdminLogsPanel() {
  const [view, setView] = useState(ADMIN_LOGS[0].key);
  const log = ADMIN_LOGS.find((l) => l.key === view);
  const toggles = (
    <div role="group" aria-label="Choose a log" className="inline-flex max-w-full shrink-0 overflow-x-auto rounded-md border border-border bg-surface-subtle p-0.5">
      {ADMIN_LOGS.map((l) => (
        <button
          key={l.key}
          type="button"
          aria-pressed={l.key === view}
          onClick={() => setView(l.key)}
          className={cn("whitespace-nowrap rounded px-3 py-1 text-xs font-medium text-muted-foreground hover:text-foreground", l.key === view && "bg-card text-foreground shadow-card")}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
  return <AdminTable key={log.key} title="Activity logs" entity={log.entity} sort={log.sort} columns={log.columns} preview={5} action={toggles} />;
}