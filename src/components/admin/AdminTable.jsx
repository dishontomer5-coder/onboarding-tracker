import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import Panel, { EmptyRow, LoadingRows } from "@/components/ui-kit/Panel";

export default function AdminTable({ title, entity, sort, columns }) {
  const { data, isPending } = useQuery({
    queryKey: ["admin", entity],
    queryFn: () => base44.entities[entity].list({ sort, limit: 50 }),
  });
  const rows = data?.items ?? [];

  return (
    <Panel title={title} subtitle="Latest 50">
      {isPending ? <LoadingRows /> : rows.length === 0 ? <EmptyRow>No records yet.</EmptyRow> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                {columns.map((c) => <th key={c.key} className="whitespace-nowrap px-4 py-2 font-medium">{c.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="data-row border-b border-border last:border-0">
                  {columns.map((c) => (
                    <td key={c.key} className={c.mono ? "whitespace-nowrap px-4 py-2.5 font-mono text-xs" : "px-4 py-2.5"}>
                      {c.render ? c.render(r[c.key], r) : r[c.key] ?? "—"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}