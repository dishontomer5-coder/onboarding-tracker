import { useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import usePhonePreview from "@/hooks/usePhonePreview";
import FilterChip from "@/components/ui-kit/FilterChip";
import { base44 } from "@/api/base44Client";
import Panel, { EmptyRow, ErrorState, LoadingRows } from "@/components/ui-kit/Panel";
import TaskStatusControl from "@/components/account/TaskStatusControl";
import TaskDueDate from "@/components/account/TaskDueDate";
import AddTaskForm from "@/components/account/AddTaskForm";
import TaskOwnerControl from "@/components/account/TaskOwnerControl";
import TaskFill, { OverdueNote } from "@/components/account/TaskFill";
import { todayISO } from "@/lib/constants";
import { taskProgress } from "@/lib/taskProgress";
import { cn } from "@/lib/utils";

export default function AccountTasks({ account, editable }) {
  const [view, setView] = useState("Open");
  const filter = { account_monday_item_id: account.monday_item_id, is_archived: { $ne: true } };
  if (view !== "All") filter.status = view === "Done" ? "Done" : { $ne: "Done" };
  const query = useInfiniteQuery({
    queryKey: ["tasks", account.monday_item_id, view],
    enabled: !!account.monday_item_id,
    initialPageParam: undefined,
    queryFn: async ({ pageParam }) => {
      const entity = base44.entities.OnboardingTask;
      const [page, total] = await Promise.all([entity.filter(filter, { sort: "due_date", limit: 100, cursor: pageParam }), pageParam ? undefined : entity.count(filter)]);
      return { ...page, total };
    },
    getNextPageParam: page => page.has_more ? page.next_cursor : undefined,
  });
  const tasks = query.data?.pages.flatMap(page => page.items) ?? [];
  const total = query.data?.pages[0]?.total;
  const { visible, more } = usePhonePreview(tasks, `${account.id}:${view}`);
  const today = todayISO();

  return (
    <Panel title="Onboarding tasks" subtitle={total != null && `${total} ${total === 1 ? 'task' : 'tasks'}`}>
      {account.monday_item_id && <div role="group" aria-label="Filter tasks" className="flex flex-wrap gap-2 border-b px-4 py-2">
        {["Open", "All", "Done"].map(label => <FilterChip key={label} active={view === label} onClick={() => setView(label)}>{label}</FilterChip>)}
      </div>}
      {!account.monday_item_id ? <EmptyRow>No tasks linked to this account.</EmptyRow> : query.isPending ? <LoadingRows /> : query.isLoadingError ? <ErrorState onRetry={() => query.refetch()} /> : tasks.length === 0 ? <EmptyRow>{view === 'Open' ? 'No open tasks.' : view === 'Done' ? 'No completed tasks.' : 'No tasks yet.'}</EmptyRow> : (
        <ul className="divide-y divide-border">
          {visible.map((t) => {
            const overdue = t.due_date && t.due_date < today && t.status !== "Done";
            const progress = taskProgress(t);
            return (
              <li key={t.id} className={cn("data-row relative isolate flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5", t.status === "Done" && "opacity-60")}>
                <TaskFill progress={progress} />
                <div className="min-w-0 basis-full md:flex-1">
                  <p className="text-sm font-medium">{t.title}</p>
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                    <TaskOwnerControl task={t} account={account} editable={editable} />
                    {t.blocker_type && <span>· Blocker: {t.blocker_type}</span>}
                    <OverdueNote progress={progress} prefix="· " />
                  </div>
                </div>
                <TaskDueDate task={t} editable={editable} overdue={overdue} />
                <TaskStatusControl task={t} editable={editable} />
              </li>
            );
          })}
        </ul>
      )}
      {more || (query.hasNextPage && <button className="w-full py-2 text-sm text-primary" disabled={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>{query.isFetchingNextPage ? 'Loading…' : query.isFetchNextPageError ? 'Try again' : 'Load more tasks'}</button>)}
      {editable && account.has_rollout && account.monday_item_id && <AddTaskForm account={account} />}
    </Panel>
  );
}