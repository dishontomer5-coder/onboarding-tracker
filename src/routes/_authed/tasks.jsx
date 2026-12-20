import { useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowDownUp, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import Panel, { EmptyRow, ErrorState, LoadingRows } from "@/components/ui-kit/Panel";
import TaskStatusControl from "@/components/account/TaskStatusControl";
import TaskDueDate from "@/components/account/TaskDueDate";
import TaskOwnerControl from "@/components/account/TaskOwnerControl";
import TaskFill, { OverdueNote } from "@/components/account/TaskFill";
import { taskProgress } from "@/lib/taskProgress";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/lib/AuthContext";
import { TASK_STATUSES, todayISO } from "@/lib/constants";
import { updateTask } from "@/lib/edit-fns";
import usePeopleNames from "@/hooks/usePeopleNames";
import { canEditRecord } from "@/lib/permissions";
import { cn } from "@/lib/utils";

import usePhonePreview from '@/hooks/usePhonePreview';
import PhoneTasks from '@/components/mobile/PhoneTasks';

const VIEWS = {
  open: { label: "Open", test: (t) => t.status !== "Done" },
  overdue: { label: "Overdue", test: (t, today) => t.status !== "Done" && t.due_date && t.due_date < today },
  stuck: { label: "Stuck", test: (t) => t.status === "Stuck" },
  done: { label: "Done", test: (t) => t.status === "Done" },
  all: { label: "All", test: () => true },
};
const SORTS = {
  due: { label: "Due date", cmp: (a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") },
  account: { label: "Account", cmp: (a, b) => (a.account?.account_name ?? "").localeCompare(b.account?.account_name ?? "") || (a.due_date ?? "").localeCompare(b.due_date ?? "") },
  status: { label: "Status", cmp: (a, b) => TASK_STATUSES.indexOf(a.status) - TASK_STATUSES.indexOf(b.status) || (a.due_date ?? "").localeCompare(b.due_date ?? "") },
  owner: { label: "Owner", cmp: (a, b) => (a.owner_email ?? "~").localeCompare(b.owner_email ?? "~") || (a.due_date ?? "").localeCompare(b.due_date ?? "") },
};

export const Route = createFileRoute("/_authed/tasks")({
  validateSearch: (s) => ({
    view: typeof s.view === "string" && VIEWS[s.view] ? s.view : undefined,
    owner: typeof s.owner === "string" && s.owner ? s.owner.toLowerCase() : undefined,
    sort: typeof s.sort === "string" && SORTS[s.sort] ? s.sort : undefined,
  }),
  head: () => ({ meta: [{ title: "Tasks · Ridgeline CRM" }] }),
  component: TasksPage,
});

const listAll = async (entity, query, sort) => {
  const out = [];
  for (let skip = 0; skip < 2000; skip += 200) {
    const page = await entity.filter(query, { sort, limit: 200, skip });
    out.push(...page.items);
    if (page.items.length < 200) break;
  }
  return out;
};

function TasksPage() {
  const { view = "open", owner, sort = "due" } = Route.useSearch();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { nameOf } = usePeopleNames();
  const today = todayISO();
  const me = user?.email?.toLowerCase();
  const set = (patch) => navigate({ to: "/tasks", search: (s) => ({ ...s, ...patch }) });

  const tasksQ = useQuery({ queryKey: ["all-tasks"], queryFn: () => listAll(base44.entities.OnboardingTask, { is_archived: { $ne: true } }, "due_date") });
  const accountsQ = useQuery({ queryKey: ["accounts", "tasks-lookup"], queryFn: () => listAll(base44.entities.Account, {}, "account_name") });

  const rows = useMemo(() => {
    const byItem = new Map((accountsQ.data ?? []).filter((a) => a.monday_item_id).map((a) => [a.monday_item_id, a]));
    return (tasksQ.data ?? []).map((t) => ({ ...t, account: byItem.get(t.account_monday_item_id) }));
  }, [tasksQ.data, accountsQ.data]);

  const owners = useMemo(() => [...new Set(rows.map((r) => r.owner_email?.toLowerCase()).filter(Boolean))].sort(), [rows]);
  const counts = useMemo(() => Object.fromEntries(Object.entries(VIEWS).map(([k, v]) => [k, rows.filter((r) => v.test(r, today) && (!owner || r.owner_email?.toLowerCase() === owner)).length])), [rows, owner, today]);
  const shown = useMemo(
    () => rows.filter((r) => VIEWS[view].test(r, today) && (!owner || r.owner_email?.toLowerCase() === owner)).sort(SORTS[sort].cmp),
    [rows, view, owner, sort, today]
  );

  const [selected, setSelected] = useState(() => new Set());
  const {phone, visible, more} = usePhonePreview(shown, JSON.stringify([view, owner, sort]));
  const editableShown = visible.filter((r) => r.account && canEditRecord(user, r.account));
  const picked = editableShown.filter((r) => selected.has(r.id));
  const toggle = (id) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const allPicked = editableShown.length > 0 && picked.length === editableShown.length;

  const loading = tasksQ.isPending || accountsQ.isPending;
  const failed = tasksQ.isLoadingError || accountsQ.isLoadingError;
  if (phone) return <PhoneTasks {...{rows,shown,view,sort,owner,owners,nameOf,set,today,loading,failed}} views={VIEWS} sorts={SORTS} retry={()=>{tasksQ.refetch();accountsQ.refetch()}}/>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Tasks</h1>
        <p className="mt-1 text-sm text-muted-foreground">Every onboarding task on your accounts. Changes are saved to Monday.com.</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter tasks">
          {Object.entries(VIEWS).map(([k, v]) => (
            <button key={k} type="button" aria-pressed={view === k} onClick={() => { setSelected(new Set()); set({ view: k === "open" ? undefined : k }); }}
              className={cn("inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors",
                view === k ? "border-primary bg-primary-soft text-primary" : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground")}>
              {v.label}
              {!loading && <span className={cn("rounded-full px-1.5 text-xs tabular-nums", view === k ? "bg-primary/10" : "bg-muted", k === "overdue" && counts[k] > 0 && "text-danger-foreground")}>{counts[k]}</span>}
            </button>
          ))}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Select value={owner ?? "__all"} onValueChange={(v) => { setSelected(new Set()); set({ owner: v === "__all" ? undefined : v }); }}>
            <SelectTrigger className="h-8 w-48 text-sm" aria-label="Filter by owner"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__all">Everyone</SelectItem>
              {me && <SelectItem value={me}>Me</SelectItem>}
              {owners.filter((o) => o !== me).map((o) => [o, nameOf(o)]).sort((a, b) => a[1].localeCompare(b[1])).map(([o, name]) => <SelectItem key={o} value={o}>{name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={sort} onValueChange={(v) => set({ sort: v === "due" ? undefined : v })}>
            <SelectTrigger className="h-8 w-40 text-sm" aria-label="Sort tasks"><ArrowDownUp className="mr-1 h-3.5 w-3.5 text-muted-foreground" /><SelectValue /></SelectTrigger>
            <SelectContent>{Object.entries(SORTS).map(([k, v]) => <SelectItem key={k} value={k}>Sort: {v.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>

      {picked.length > 0 && <BulkBar tasks={picked} onDone={() => setSelected(new Set())} />}

      <Panel
        title={`${VIEWS[view].label} tasks`}
        subtitle={loading ? "Loading…" : `${shown.length} ${shown.length === 1 ? "task" : "tasks"}${owner ? ` · ${nameOf(owner)}` : ""}`}
        action={owner && <Button size="sm" variant="ghost" className="h-8" onClick={() => set({ owner: undefined })}><X className="mr-1 h-3.5 w-3.5" />Clear owner</Button>}
      >
        {failed ? <ErrorState title="Couldn't load tasks" onRetry={() => { tasksQ.refetch(); accountsQ.refetch(); }} /> : loading ? <LoadingRows rows={6} /> : shown.length === 0 ? (
          <EmptyRow>{view === "overdue" ? "Nothing overdue. Nice." : "No tasks match these filters."}</EmptyRow>
        ) : (
          <div role={phone ? 'group' : 'table'} aria-label="Tasks">
            <div role={phone ? undefined : 'row'} className="hidden grid-cols-[2rem_minmax(0,2fr)_minmax(0,1fr)_9.5rem_9.5rem] items-center gap-3 border-b border-border px-4 py-2 text-xs font-medium text-muted-foreground md:grid">
              <span role="columnheader">
                {editableShown.length > 0 && <Checkbox checked={allPicked} onCheckedChange={(v) => setSelected(v ? new Set(editableShown.map((r) => r.id)) : new Set())} aria-label="Select all tasks" />}
              </span>
              <span role="columnheader">Task · account</span>
              <span role="columnheader">Owner</span>
              <span role="columnheader">Due</span>
              <span role="columnheader">Status</span>
            </div>
            <ul className="divide-y divide-border">
              {visible.map((t) => {
                const editable = !!t.account && canEditRecord(user, t.account);
                const overdue = t.due_date && t.due_date < today && t.status !== "Done";
                const progress = taskProgress(t);
                return (
                  <li key={t.id} role={phone ? undefined : 'row'} className={cn("data-row relative isolate grid grid-cols-[2rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2 px-4 py-2.5 md:grid-cols-[2rem_minmax(0,2fr)_minmax(0,1fr)_9.5rem_9.5rem]", selected.has(t.id) && "bg-primary-soft/60", t.status === "Done" && "opacity-60")}>
                    <TaskFill progress={progress} />
                    <span role={phone ? undefined : 'cell'}>{editable && <Checkbox checked={selected.has(t.id)} onCheckedChange={() => toggle(t.id)} aria-label={`Select ${t.title}`} />}</span>
                    <div role={phone ? undefined : 'cell'} className="min-w-0">
                      <p className="md:truncate text-sm font-medium" title={t.title}>{t.title}</p>
                      <p className="md:truncate text-xs">
                        {t.account ? <Link to="/accounts/$accountId" params={{ accountId: t.account.id }} className="text-primary hover:underline">{t.account.account_name}</Link> : <span className="text-muted-foreground">No account</span>}
                        {t.blocker_type && <span className="text-warning-foreground"> · Blocker: {t.blocker_type}</span>}
                        <OverdueNote progress={progress} prefix=" · " />
                      </p>
                    </div>
                    <div role={phone ? undefined : 'cell'} className="col-start-2 min-w-0 text-sm md:col-start-auto">
                      {t.account ? <TaskOwnerControl task={t} account={t.account} editable={editable} /> : nameOf(t.owner_email)}
                    </div>
                    <div role={phone ? undefined : 'cell'} className="col-start-2 md:col-start-auto"><TaskDueDate task={t} editable={editable} overdue={overdue} /></div>
                    <div role={phone ? undefined : 'cell'} className="col-start-2 md:col-start-auto"><TaskStatusControl task={t} editable={editable} /></div>
                  </li>
                );
              })}
            </ul>
            {more}
          </div>
        )}
      </Panel>
    </div>
  );
}

// Applies one change to every selected task, one at a time through the same checked server function.
function BulkBar({ tasks, onDone }) {
  const update = useServerFn(updateTask);
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const me = user?.email?.toLowerCase();
  const canTakeAll = tasks.every((t) => [t.account?.csm_email, t.account?.ae_email, t.account?.se_email].some((e) => e?.toLowerCase() === me));

  const run = async (label, patchFor) => {
    setBusy(true);
    let ok = 0;
    const failed = [];
    for (const t of tasks) {
      const patch = patchFor(t);
      if (!patch) continue;
      try {
        const res = await update({ data: { id: t.id, ...patch } });
        if (res?.error) failed.push(t.title);
        else ok += 1;
      } catch {
        failed.push(t.title);
      }
    }
    setBusy(false);
    ["all-tasks", "tasks", "account", "accounts", "dashboard", "timeline"].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] }));
    if (failed.length) toast.error(`${label}: ${ok} saved, ${failed.length} failed (${failed.slice(0, 3).join(", ")}${failed.length > 3 ? "…" : ""})`);
    else toast.success(`${label}: ${ok} ${ok === 1 ? "task" : "tasks"} saved to Monday.com`);
    onDone();
  };

  const shiftDays = (iso, n) => { const d = new Date(`${iso ?? todayISO()}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

  return (
    <div className="card-surface sticky top-2 z-10 flex flex-wrap items-center gap-2 px-4 py-2.5" role="toolbar" aria-label="Bulk actions">
      <span className="mr-2 text-sm font-medium">{tasks.length} selected</span>
      <Select disabled={busy} onValueChange={(status) => run(`Status → ${status}`, (t) => (t.status === status ? null : { status }))}>
        <SelectTrigger className="h-8 w-40 text-sm" aria-label="Set status for selected"><SelectValue placeholder="Set status" /></SelectTrigger>
        <SelectContent>{TASK_STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
      </Select>
      <Select disabled={busy} onValueChange={(n) => run(`Due +${n} days`, (t) => ({ due_date: shiftDays(t.due_date, Number(n)) }))}>
        <SelectTrigger className="h-8 w-40 text-sm" aria-label="Push due dates for selected"><SelectValue placeholder="Push due date" /></SelectTrigger>
        <SelectContent>{[7, 14, 30].map((n) => <SelectItem key={n} value={String(n)}>+{n} days</SelectItem>)}</SelectContent>
      </Select>
      {canTakeAll && <Button size="sm" variant="outline" className="h-8" disabled={busy} onClick={() => run("Assigned to you", (t) => (t.owner_email?.toLowerCase() === me ? null : { owner_email: me }))}>Assign to me</Button>}
      <Select disabled={busy} onValueChange={(role) => run(`Assigned to each account's ${role.toUpperCase()}`, (t) => { const e = t.account?.[`${role}_email`]?.toLowerCase(); return e && e !== t.owner_email?.toLowerCase() ? { owner_email: e } : null; })}>
        <SelectTrigger className="h-8 w-44 text-sm" aria-label="Assign selected to a role"><SelectValue placeholder="Assign to role" /></SelectTrigger>
        <SelectContent><SelectItem value="csm">Account's CSM</SelectItem><SelectItem value="ae">Account's AE</SelectItem><SelectItem value="se">Account's SE</SelectItem></SelectContent>
      </Select>
      {busy && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
      <Button size="sm" variant="ghost" className="ml-auto h-8" disabled={busy} onClick={onDone}>Clear</Button>
    </div>
  );
}