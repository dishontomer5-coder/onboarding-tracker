import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { formatDate } from "@/lib/constants";

const KIND = { call: "Call", meeting: "Meeting", note: "Note" };

// The 2 newest calls, meetings or notes, read as the signed-in user.
export default function BriefActivities({ accountId }) {
  const q = useQuery({
    queryKey: ["timeline", accountId, "latest-2"],
    queryFn: async () => (await base44.entities.Activity.filter({ account_id: accountId, kind: { $in: ["call", "meeting", "note"] } }, { sort: "-created_at", limit: 2 })).items,
  });
  if (q.isPending) return <div className="h-10 animate-pulse rounded bg-muted" />;
  if (q.isError) return <p className="text-muted-foreground">Couldn't load activity. <button type="button" onClick={() => q.refetch()} className="font-medium text-primary hover:underline">Try again</button></p>;
  if (q.data.length === 0) return <p className="text-muted-foreground">No calls, meetings or notes yet.</p>;
  return (
    <ul className="space-y-2">
      {q.data.map((x) => (
        <li key={x.id} className="rounded-md border border-border bg-surface-subtle px-3 py-2">
          <p className="text-xs text-muted-foreground"><span className="font-medium text-foreground">{KIND[x.kind]}</span> · {formatDate(x.created_at)}{x.contact_name ? ` · ${x.contact_name}` : ""}</p>
          <p className="mt-0.5 line-clamp-2 break-words">{x.title || x.body || "No details"}</p>
        </li>
      ))}
    </ul>
  );
}