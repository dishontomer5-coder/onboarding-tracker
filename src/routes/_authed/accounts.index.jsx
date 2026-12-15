import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { base44 } from "@/api/base44Client";
import Panel, { EmptyRow, ErrorState, LoadingRows } from "@/components/ui-kit/Panel";
import StatusBadge from "@/components/ui-kit/StatusBadge";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/constants";

export const Route = createFileRoute("/_authed/accounts/")({
  validateSearch: (s) => ({ q: typeof s.q === "string" && s.q ? s.q : undefined }),
  head: () => ({ meta: [{ title: "Accounts · Onboarding Tracker" }] }),
  component: AccountsPage,
});

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function AccountsPage() {
  const { q } = Route.useSearch();
  const navigate = useNavigate();
  const query = useInfiniteQuery({
    queryKey: ["accounts", q ?? ""],
    queryFn: ({ pageParam }) =>
      base44.entities.Account.filter({ ...(q ? { account_name: { $regex: escapeRegex(q), $options: "i" } } : {}) }, { sort: "account_name", limit: 50, cursor: pageParam }),
    initialPageParam: undefined,
    getNextPageParam: (last) => (last.has_more ? last.next_cursor : undefined),
  });
  const accounts = query.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="page-title">Accounts</h1>
        <form
          onSubmit={(e) => { e.preventDefault(); const v = new FormData(e.currentTarget).get("q")?.toString().trim(); navigate({ to: "/accounts", search: v ? { q: v } : {} }); }}
          className="flex w-full items-center gap-2 rounded-md border border-input bg-card px-3 transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15 sm:w-72"
        >
          <Search className="h-4 w-4 text-muted-foreground" />
          <input key={q} name="q" defaultValue={q ?? ""} placeholder="Search by name" aria-label="Search accounts by name" className="h-10 flex-1 bg-transparent text-base outline-none md:text-sm" />
        </form>
      </div>
      <Panel title={q ? `Results for “${q}”` : "All accounts"} subtitle={query.isSuccess ? `${accounts.length}${query.hasNextPage ? "+" : ""} ${accounts.length === 1 ? "account" : "accounts"}` : undefined}>
        {query.isPending ? <LoadingRows rows={5} /> : query.isLoadingError ? <ErrorState title="Couldn't load accounts" onRetry={() => query.refetch()} /> : accounts.length === 0 ? (
          <EmptyRow>
            {q ? <>No accounts match “{q}”. <Link to="/accounts" className="font-medium text-primary hover:underline">Show all accounts</Link></> : "No accounts to show yet. Accounts appear here after the next HubSpot sync."}
          </EmptyRow>
        ) : (
          <>
          <div aria-hidden className="hidden items-center gap-x-4 border-b border-border bg-surface-subtle px-4 py-2 text-xs font-medium text-muted-foreground md:flex">
            <span className="flex-1">Account</span>
            <span className="hidden w-40 lg:block">Stage</span>
            <span className="w-32">Target go-live</span>
            <span className="w-24">Plan health</span>
            <span className="w-24">Attention</span>
          </div>
          <ul className="divide-y divide-border">
            {accounts.map((a) => (
              <li key={a.id}>
                <Link to="/accounts/$accountId" params={{ accountId: a.id }} className="data-row flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{a.account_name}</p>
                    <p className="mono-id truncate">{a.domain ?? "—"}</p>
                  </div>
                  <span className="hidden w-40 text-sm text-muted-foreground lg:block">{a.stage ?? "—"}</span>
                  <span className="hidden w-32 text-sm text-muted-foreground md:block">{formatDate(a.target_go_live)}</span>
                  <span className="md:w-24"><StatusBadge value={a.plan_health} /></span>
                  <span className="md:w-24">{a.attention_flag ? <StatusBadge value="Attention" tone="red" /> : <span className="hidden text-sm text-muted-foreground md:inline">—</span>}</span>
                </Link>
              </li>
            ))}
          </ul>
          </>
        )}
        {query.hasNextPage && (
          <div className="border-t border-border p-3 text-center">
            <Button variant="ghost" onClick={() => query.fetchNextPage()} disabled={query.isFetchingNextPage}>
              {query.isFetchingNextPage ? "Loading…" : "Load more"}
            </Button>
          </div>
        )}
      </Panel>
    </div>
  );
}