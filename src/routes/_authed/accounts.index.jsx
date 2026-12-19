import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { differenceInCalendarDays, parseISO } from "date-fns";
import { Search, X } from "lucide-react";
import { base44 } from "@/api/base44Client";
import Panel, { EmptyRow, ErrorState, LoadingRows } from "@/components/ui-kit/Panel";
import StatusBadge from "@/components/ui-kit/StatusBadge";
import { Button } from "@/components/ui/button";
import { ACCOUNT_VIEWS, CHIP_VIEWS, loadOverdueByAccount } from "@/lib/accountViews";
import { formatDate } from "@/lib/constants";
import NewAccountDialog from "@/components/accounts/NewAccountDialog";
import usePeopleNames from "@/hooks/usePeopleNames";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/accounts/")({
  validateSearch: (s) => ({
    q: typeof s.q === "string" && s.q ? s.q : undefined,
    view: typeof s.view === "string" && ACCOUNT_VIEWS[s.view] ? s.view : undefined,
    sort: typeof s.sort === "string" && SORTS[s.sort] ? s.sort : undefined,
  }),
  head: () => ({ meta: [{ title: "Accounts · Ridgeline CRM" }] }),
  component: AccountsPage,
});

import usePhonePreview from '@/hooks/usePhonePreview';
import PhoneList from '@/components/mobile/PhoneList';
import PhoneAccounts from '@/components/mobile/PhoneAccounts';
import PhoneRecords from '@/components/mobile/PhoneRecords';
import { useIsMobile } from '@/hooks/use-mobile';

const SORTS = {
  name: { label: "Name", sort: "account_name" },
  renewal: { label: "Renewal (soonest)", sort: "deal_close_date" },
  golive: { label: "Go-live (soonest)", sort: "target_go_live" },
};

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const daysLate = (iso) => differenceInCalendarDays(new Date(), parseISO(iso));

function AccountsPage() {
  const { q, view, sort } = Route.useSearch();
  const navigate = useNavigate();
  const phone = useIsMobile();
  if(phone) return <PhoneAccounts {...{q,view,sort}} set={patch=>navigate({to:'/accounts',search:s=>({...s,...patch})})}>
    {view==='overdue' ? <OverdueList q={q} sort={sort}/> : <AccountList {...{q,view,sort}}/>}
  </PhoneAccounts>;
  const def = view ? ACCOUNT_VIEWS[view] : null;
  const setView = (v) => navigate({ to: "/accounts", search: { ...(q ? { q } : {}), ...(v ? { view: v } : {}), ...(sort ? { sort } : {}) } });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-center gap-3"><h1 className="page-title">Accounts</h1><NewAccountDialog /></div>
        <form
          onSubmit={(e) => { e.preventDefault(); const v = new FormData(e.currentTarget).get("q")?.toString().trim(); navigate({ to: "/accounts", search: { ...(v ? { q: v } : {}), ...(view ? { view } : {}) } }); }}
          className="flex w-full items-center gap-2 rounded-md border border-input bg-card px-3 transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15 sm:w-72"
        >
          <Search className="h-4 w-4 text-muted-foreground" />
          <input key={q} name="q" defaultValue={q ?? ""} placeholder="Search by name" aria-label="Search accounts by name" className="h-10 flex-1 bg-transparent text-base outline-none md:text-sm" />
        </form>
      </div>

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter accounts">
        <Chip active={!view} onClick={() => setView(undefined)}>All</Chip>
        {CHIP_VIEWS.map((v) => (
          <Chip key={v} active={view === v} onClick={() => setView(v)}>{ACCOUNT_VIEWS[v].label}</Chip>
        ))}
        {view && !CHIP_VIEWS.includes(view) && <Chip active onClick={() => setView(undefined)}>{def.label} <X className="h-3.5 w-3.5" /></Chip>}
        {view !== "overdue" && (
          <label className="ml-auto flex items-center gap-2 text-sm text-muted-foreground">
            Sort
            <select value={sort ?? "default"} onChange={(e) => navigate({ to: "/accounts", search: (s) => ({ ...s, sort: e.target.value === "default" ? undefined : e.target.value }) })}
              className="h-8 rounded-md border border-input bg-card px-2 text-sm text-foreground focus-ring">
              <option value="default">{def?.sort ? "Most urgent" : "Name"}</option>
              {Object.entries(SORTS).filter(([k]) => def?.sort || k !== "name").map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </label>
        )}
      </div>

      {view === "overdue" ? <OverdueList q={q} /> : <AccountList q={q} view={view} sort={sort} />}
    </div>
  );
}

function Chip({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex h-8 items-center gap-1 rounded-full border px-3 text-sm font-medium transition-colors",
        active ? "border-primary bg-primary-soft text-primary" : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
      )}
    >
      {children}
    </button>
  );
}

function AccountList({ q, view, sort }) {
  const def = view ? ACCOUNT_VIEWS[view] : null;
  const { nameOf } = usePeopleNames();
  const query = useInfiniteQuery({
    queryKey: ["accounts", view ?? "all", q ?? "", sort ?? "default"],
    queryFn: ({ pageParam }) =>
      base44.entities.Account.filter(
        { ...(def ? def.query() : {}), ...(q ? { account_name: { $regex: escapeRegex(q), $options: "i" } } : {}) },
        { sort: (sort && SORTS[sort].sort) ?? def?.sort ?? "account_name", limit: 50, cursor: pageParam }
      ),
    initialPageParam: undefined,
    getNextPageParam: (last) => (last.has_more ? last.next_cursor : undefined),
  });
  const accounts = query.data?.pages.flatMap((p) => p.items) ?? [];
  const {visible, more, phone} = usePhonePreview(accounts, JSON.stringify([q,view,sort]));
  if(phone) return <PhoneRecords items={accounts} query={query} scope={JSON.stringify([q,view,sort])}/>;
  const title = def ? def.label : q ? `Results for “${q}”` : "All accounts";
  const count = query.isSuccess ? `${accounts.length}${query.hasNextPage ? "+" : ""} ${accounts.length === 1 ? "account" : "accounts"}${def && q ? ` matching “${q}”` : ""}` : undefined;

  return (
    <Panel title={title} subtitle={count}>
      {def && <p className="border-b border-border bg-surface-subtle px-4 py-2.5 text-sm text-muted-foreground">{def.explain}</p>}
      {query.isPending ? <LoadingRows rows={5} /> : query.isLoadingError ? <ErrorState title="Couldn't load accounts" onRetry={() => query.refetch()} /> : accounts.length === 0 ? (
        <EmptyRow>
          {q ? <>No accounts match “{q}”{def ? ` in ${def.label}` : ""}. <Link to="/accounts" className="font-medium text-primary hover:underline">Show all accounts</Link></>
            : def ? `Nothing here right now. No accounts in ${def.label.toLowerCase()}.`
            : "No accounts to show yet. Accounts appear here after the next HubSpot sync."}
        </EmptyRow>
      ) : (
        <>
          <div aria-hidden className="hidden items-center gap-x-4 border-b border-border px-4 py-2 text-xs font-medium text-muted-foreground md:flex">
            <span className="flex-1">Account</span>
            <span className="hidden w-40 lg:block">Stage</span>
            <span className="w-32">Target go-live</span>
            <span className="w-24">Plan health</span>
            <span className="w-28">Renewal</span>
          </div>
          <ul className="divide-y divide-border">
            {visible.map((a) => (
              <li key={a.id}>
                <Link to="/accounts/$accountId" params={{ accountId: a.id }} className="data-row flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-3">
                  <div className="min-w-0 basis-full md:flex-1">
                    <p className="truncate text-sm font-medium">{a.account_name}</p>
                    {a.attention_flag && a.attention_reason && (view === "attention" || view === "golive")
                      ? <p className="text-sm text-danger-foreground">{a.attention_reason}</p>
                      : null}
                    <p className="truncate text-xs text-muted-foreground">
                      CSM {a.csm_email ? nameOf(a.csm_email) : "unassigned"}{a.ae_email ? ` · AE ${nameOf(a.ae_email)}` : ""}
                      {a.attention_flag && view !== "attention" && view !== "golive" && <span className="ml-2 font-medium text-danger-foreground">Needs attention</span>}
                    </p>
                  </div>
                  <span className="hidden w-40 text-sm text-muted-foreground lg:block">{a.stage ?? (a.has_rollout ? "—" : "No rollout")}</span>
                  <span className="hidden w-32 text-sm md:block">
                    {a.target_go_live && view === "golive"
                      ? <StatusBadge value={`${daysLate(a.target_go_live)}d late`} tone={daysLate(a.target_go_live) > 14 ? "red" : "amber"} />
                      : <span className="text-muted-foreground">{formatDate(a.target_go_live)}</span>}
                  </span>
                  <span className="md:w-24"><StatusBadge value={a.plan_health} /></span>
                  <span className="text-sm text-muted-foreground md:w-28">{a.deal_close_date ? formatDate(a.deal_close_date) : "—"}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      {more}
      {!more && query.hasNextPage && (
        <div className="border-t border-border p-3 text-center">
          <Button variant="ghost" onClick={() => query.fetchNextPage()} disabled={query.isFetchingNextPage}>
            {query.isFetchingNextPage ? "Loading…" : "Load more"}
          </Button>
        </div>
      )}
    </Panel>
  );
}

function OverdueList({ q, sort }) {
  const def = ACCOUNT_VIEWS.overdue;
  const { nameOf } = usePeopleNames();
  const query = useQuery({ queryKey: ["accounts", "overdue"], queryFn: () => loadOverdueByAccount(base44.entities) });
  const groups = (query.data ?? []).filter((g) => !q || g.account.account_name.toLowerCase().includes(q.toLowerCase()));
  const { visible, more, phone } = usePhonePreview(groups, q ?? 'overdue');
  if(phone) {
    const items = groups.map(g=>g.account);
    const field = SORTS[sort]?.sort;
    if(field) items.sort((a,b)=>(a[field]||'\uffff').localeCompare(b[field]||'\uffff'));
    return <PhoneRecords items={items} query={query} scope={JSON.stringify([q,sort])}/>;
  }
  const taskCount = groups.reduce((n, g) => n + g.tasks.length, 0);

  return (
    <Panel title={def.label} subtitle={query.isSuccess ? `${taskCount} ${taskCount === 1 ? "task" : "tasks"} across ${groups.length} ${groups.length === 1 ? "account" : "accounts"}` : undefined}>
      <p className="border-b border-border bg-surface-subtle px-4 py-2.5 text-sm text-muted-foreground">{def.explain}</p>
      {query.isPending ? <LoadingRows rows={5} /> : query.isLoadingError ? <ErrorState title="Couldn't load overdue tasks" onRetry={() => query.refetch()} /> : groups.length === 0 ? (
        <EmptyRow>{q ? `No overdue tasks on accounts matching “${q}”.` : "No overdue tasks. Everything is on schedule."}</EmptyRow>
      ) : (
        <ul className="divide-y divide-border">
          {visible.map(({ account, tasks }) => (
            <li key={account.id}>
              <PhoneList items={tasks}>{entries => (
                <Link to="/accounts/$accountId" params={{ accountId: account.id }} className="data-row block px-4 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className="truncate text-sm font-medium">{account.account_name}</p>
                    <StatusBadge value={`${tasks.length} overdue`} tone="red" />
                  </div>
                  <ul className="mt-1.5 space-y-1">
                    {entries.map((t) => (
                      <li key={t.id} className="flex flex-wrap items-baseline gap-x-2 text-sm">
                        <span className="text-foreground">{t.title}</span>
                        <span className="text-danger-foreground">{daysLate(t.due_date)}d late</span>
                        <span className="text-muted-foreground">· {t.status ?? "Not started"}{t.owner_email ? ` · ${nameOf(t.owner_email)}` : ""}</span>
                      </li>
                    ))}
                  </ul>
                </Link>
              )}</PhoneList>
            </li>
          ))}
        </ul>
      )}
      {more}
    </Panel>
  );
}