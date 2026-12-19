import { useInfiniteQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import AdminRows from "@/components/admin/AdminRows";
import { Button } from "@/components/ui/button";
import Panel, { EmptyRow, ErrorState, LoadingRows } from "@/components/ui-kit/Panel";
import { listTerritoryMismatches } from "@/lib/territory-mismatch-fns";

const COLUMNS = [
  { key: "account_name", label: "Account", render: (name, account) => (
    <Link to="/accounts/$accountId" params={{ accountId: account.id }} className="font-medium text-primary hover:underline">{name}</Link>
  ) },
  { key: "territory", label: "Account territory" },
  { key: "mismatches", label: "Owner and territory", render: (owners) => (
    <ul className="space-y-1">
      {owners.map(({ role, name, territory }) => <li key={role}>{role}: {name} <span className="text-muted-foreground">({territory})</span></li>)}
    </ul>
  ) },
];

export default function TerritoryMismatches({ userId }) {
  const load = useServerFn(listTerritoryMismatches);
  const query = useInfiniteQuery({
    queryKey: ["admin", "territory-mismatches", userId],
    queryFn: ({ pageParam }) => load({ data: { cursor: pageParam } }),
    initialPageParam: null,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
  const rows = query.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <Panel title="Territory mismatches" subtitle="Change the account territory or owner in HubSpot to resolve a mismatch.">
      {query.isPending ? <LoadingRows /> : query.isError && !query.data ? (
        <ErrorState title="Couldn't load territory mismatches" onRetry={() => query.refetch()} />
      ) : rows.length ? <AdminRows rows={rows} columns={COLUMNS} /> : <EmptyRow>No territory mismatches found.</EmptyRow>}
      {query.hasNextPage && (
        <div className="flex flex-col items-center gap-1 border-t border-border p-2">
          {query.isFetchNextPageError && <p role="alert" className="text-sm text-danger-foreground">Couldn't load more mismatches.</p>}
          <Button variant="outline" size="sm" disabled={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>
            {query.isFetchingNextPage ? "Loading…" : query.isFetchNextPageError ? "Try again" : "Load more"}
          </Button>
        </div>
      )}
    </Panel>
  );
}