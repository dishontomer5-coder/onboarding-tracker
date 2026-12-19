import { useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import Panel, { EmptyRow, LoadingRows } from "@/components/ui-kit/Panel";
import AdminRows from "@/components/admin/AdminRows";
import ShowAllToggle from "@/components/admin/ShowAllToggle";

const PAGE = 50;

// preview: rows shown until the admin expands the table. Without it the table shows the latest page.
export default function AdminTable({ title, entity, sort, columns, preview, action }) {
  const [expanded, setExpanded] = useState(false);
  const query = useInfiniteQuery({
    queryKey: ["admin", entity],
    queryFn: ({ pageParam }) => base44.entities[entity].list({ sort, limit: PAGE, ...(pageParam && { cursor: pageParam }) }),
    initialPageParam: null,
    getNextPageParam: (last) => (last.has_more ? last.next_cursor : undefined),
  });
  const rows = query.data?.pages.flatMap((p) => p.items) ?? [];
  const collapsed = preview && !expanded;
  const subtitle = !preview ? `Latest ${PAGE}` : collapsed ? `Latest ${preview}` : "All records";

  return (
    <Panel title={title} subtitle={subtitle} action={action}>
      {query.isPending ? <LoadingRows /> : rows.length === 0 ? <EmptyRow>No records yet.</EmptyRow> : (
        <>
          <AdminRows rows={collapsed ? rows.slice(0, preview) : rows} columns={columns} />
          {preview && expanded && query.hasNextPage && (
            <div className="flex justify-center border-t border-border px-4 py-2">
              <Button variant="outline" size="sm" onClick={() => query.fetchNextPage()} disabled={query.isFetchingNextPage}>
                {query.isFetchingNextPage ? "Loading…" : "Load more"}
              </Button>
            </div>
          )}
          {preview && rows.length > preview && <ShowAllToggle expanded={expanded} onToggle={() => setExpanded((v) => !v)} />}
        </>
      )}
    </Panel>
  );
}