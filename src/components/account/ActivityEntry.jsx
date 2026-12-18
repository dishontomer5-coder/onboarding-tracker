import StatusBadge from "@/components/ui-kit/StatusBadge";
import { formatDateTime } from "@/lib/constants";
import { cn } from "@/lib/utils";

const TARGET = { hubspot: "HubSpot", monday: "Monday.com", both: "HubSpot + Monday.com" };
const KIND = { note: "Note", call: "Call", meeting: "Meeting", email: "Email", system: "System" };
export const RUN_TONE = { success: "green", skipped: "gray", failed: "red" };

function titleOf(e) {
  if (e.type === "automation") return `Automation · ${e.rule}`;
  if (KIND[e.type]) return e.title ? `${KIND[e.type]} · ${e.title}` : KIND[e.type];
  return e.record ? `${e.field} · ${e.record}` : e.field;
}

function Badge({ e }) {
  if (e.type === "automation") return <StatusBadge value={e.status} tone={RUN_TONE[e.status]} />;
  if (e.source === "hubspot") return <StatusBadge value="From HubSpot" tone="blue" />;
  return <StatusBadge value={TARGET[e.target]} tone="gray" />;
}

export default function ActivityEntry({ e }) {
  return (
    <li className="space-y-1 px-4 py-3">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span className="font-medium text-foreground">{titleOf(e)}</span>
        <Badge e={e} />
        {e.direction && <span>{e.direction}</span>}
        {e.who && <span>{e.who}</span>}
        <span>· {formatDateTime(e.at)}</span>
      </div>
      {e.type === "change" ? (
        <p className="text-sm"><span className="text-muted-foreground">{e.from || "—"}</span> → {e.to || "—"}</p>
      ) : e.text ? (
        <p className={cn("whitespace-pre-wrap break-words text-sm", e.source === "hubspot" && "line-clamp-6")}>{e.text}</p>
      ) : null}
    </li>
  );
}