import { useAuth } from "@/lib/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import Panel, { EmptyRow, LoadingRows } from "@/components/ui-kit/Panel";
import TaskStatusControl from "@/components/account/TaskStatusControl";
import TaskDueDate from "@/components/account/TaskDueDate";
import AddTaskForm from "@/components/account/AddTaskForm";
import TaskOwnerControl from "@/components/account/TaskOwnerControl";
import { todayISO } from "@/lib/constants";

export default function AccountTasks({ account, editable }) {
  const { user } = useAuth();
  const { data, isPending } = useQuery({
    queryKey: ["tasks", account.monday_item_id],
    enabled: !!account.monday_item_id,
    queryFn: () => base44.entities.OnboardingTask.filter({ account_monday_item_id: account.monday_item_id, is_archived: { $ne: true } }, { sort: "due_date", limit: 100 }),
  });
  const tasks = data?.items ?? [];
  const today = todayISO();

  return (
    <Panel title="Onboarding tasks" subtitle={`${tasks.length} tasks`}>
      {!account.monday_item_id ? <EmptyRow>No tasks linked to this account.</EmptyRow> : isPending ? <LoadingRows /> : tasks.length === 0 ? <EmptyRow>No tasks yet.</EmptyRow> : (
        <ul className="divide-y divide-border">
          {tasks.map((t) => {
            const overdue = t.due_date && t.due_date < today && t.status !== "Done";
            return (
              <li key={t.id} className="data-row flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{t.title}</p>
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                    <TaskOwnerControl task={t} account={account} user={user} editable={editable} />
                    {t.blocker_type && <span>· Blocker: {t.blocker_type}</span>}
                  </div>
                </div>
                <TaskDueDate task={t} editable={editable} overdue={overdue} />
                <TaskStatusControl task={t} editable={editable} />
              </li>
            );
          })}
        </ul>
      )}
      {editable && account.has_rollout && account.monday_item_id && <AddTaskForm account={account} />}
    </Panel>
  );
}