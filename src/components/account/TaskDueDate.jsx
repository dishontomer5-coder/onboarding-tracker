import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import useAccountAction from "@/hooks/useAccountAction";
import { updateTask } from "@/lib/edit-fns";
import { formatDate } from "@/lib/constants";

// Inline due date: saves to the Monday.com subitem when a new date is picked.
export default function TaskDueDate({ task, editable, overdue }) {
  const save = useAccountAction(updateTask, "Due date updated on Monday.com");
  const [value, setValue] = useState(task.due_date ?? "");
  useEffect(() => setValue(task.due_date ?? ""), [task.due_date]);
  const tone = overdue ? "font-medium text-[#DC2626]" : "text-muted-foreground";

  if (!editable) return <span className={`text-sm ${tone}`}>{formatDate(task.due_date)}</span>;
  const change = (e) => {
    const next = e.target.value;
    setValue(next);
    if (next && next !== task.due_date) save.mutate({ id: task.id, due_date: next });
  };
  return (
    <div className="flex items-center gap-1.5">
      <Input type="date" value={value} onChange={change} disabled={save.isPending} aria-label={`Due date for ${task.title}`} className={`h-8 w-36 text-xs ${tone}`} />
      {save.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
    </div>
  );
}