import { useServerFn } from "@tanstack/react-start";
import EditableSelect from "@/components/account/EditableSelect";
import StatusBadge from "@/components/ui-kit/StatusBadge";
import { TASK_STATUSES } from "@/lib/constants";
import { updateTaskStatus } from "@/lib/edit-fns";

const OPTIONS = TASK_STATUSES.map((v) => ({ value: v, label: v }));

export default function TaskStatusControl({ task, editable }) {
  const update = useServerFn(updateTaskStatus);
  if (!editable) return <StatusBadge value={task.status} />;
  return <EditableSelect label="Status" value={task.status} options={OPTIONS} className="w-36" onSave={(status) => update({ data: { id: task.id, status } })} />;
}