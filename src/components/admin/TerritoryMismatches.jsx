import { useInfiniteQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import AdminRows from "@/components/admin/AdminRows";
import { Button } from "@/components/ui/button";
import Panel, { EmptyRow, ErrorState, LoadingRows } from "@/components/ui-kit/Panel";
import { listTerritoryMismatches } from "@/lib/territory-mismatch-fns";

const ACCOUNT_COLUMNS = [
  { key: "account_name", label: "Account", render: (name, account) => (
    <Link to="/accounts/$accountId" params={{ accountId: account.id }} className="font-medium text-primary hover:underline">{name}</Link>
  ) },
  { key: "territory", label: "Account territory" },
];
const ownerColumn = (key, label) => ({ key, label, render: (owners) => (
  <ul className="space-y-1">
    {owners.map(({ role, name, territory }) => <li key={role}>{role}: {name}{territory && <> <span className="text-muted-foreground">({territory})</span></>}</li>)}
  </ul>
) });
const MISMATCH_COLUMNS = [...ACCOUNT_COLUMNS, ownerColumn("mismatches", "Owner and territory")];
const MISSING_COLUMNS = [...ACCOUNT_COLUMNS, ownerColumn("missing", "Owner")];

export default function TerritoryMismatches({ userId }) {
  const load = useServerFn(listTerritoryMismatches);
  const query = useInfiniteQuery({
    queryKey: ["admin", "territory-mismatches", userId],
    queryFn: ({ pageParam }) => load({ data: { cursor: pageParam } }),
    initialPageParam: null,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
  const rows = query.data?.pages.flatMap((page) => page.items) ?? [];
  const mismatches = rows.filter((row) => row.mismatches.length);
  const missing = rows.filter((row) => row.missing.length);

  return (
    <Panel title="Territory mismatches" subtitle="Change the account territory or owner in HubSpot to resolve a confirmed mismatch.">
      {query.isPending ? <LoadingRows /> : query.isError && !query.data ? (
        <ErrorState title="Couldn't load territory mismatches" onRetry={() => query.refetch()} />
      ) : (
        <>
          {mismatches.length ? <AdminRows rows={mismatches} columns={MISMATCH_COLUMNS} /> : (
            <EmptyRow>{query.hasNextPage ? "No territory mismatches in the accounts loaded so far." : "No territory mismatches found."}</EmptyRow>
          )}
          {missing.length > 0 && (
            <section className="border-t border-border" aria-label="Owner has no territory set">
              <div className="px-4 py-3">
                <h3 className="text-sm font-semibold">Owner has no territory set</h3>
                <p className="mt-0.5 text-xs text-muted-foreground">Access can’t be checked without an app user record with a territory.</p>
              </div>
              <AdminRows rows={missing} columns={MISSING_COLUMNS} />
            </section>
          )}
        </>
      )}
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