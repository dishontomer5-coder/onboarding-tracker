import { useServerFn } from "@tanstack/react-start";
import EditableSelect from "@/components/account/EditableSelect";
import { personLabel } from "@/lib/people";
import { updateTask } from "@/lib/edit-fns";

// A task can go to anyone on the account team; the choice is written to the Monday.com subitem.
export default function TaskOwnerControl({ task, account, user, editable }) {
  const update = useServerFn(updateTask);
  const owner = task.owner_email?.toLowerCase() ?? null;
  if (!editable) return <span title={task.owner_email ?? undefined}>{personLabel(task.owner_email, user)}</span>;
  const team = [["CSM", account.csm_email], ["AE", account.ae_email], ["SE", account.se_email]]
    .filter(([, e]) => e)
    .map(([role, e]) => ({ value: e.toLowerCase(), label: `${personLabel(e, user)} · ${role}` }));
  const seen = new Set();
  const options = team.filter((o) => !seen.has(o.value) && seen.add(o.value));
  if (owner && !seen.has(owner)) options.push({ value: owner, label: personLabel(owner, user) });
  return <EditableSelect label="Owner" value={owner} options={options} className="h-7 w-full max-w-[12rem] border-transparent bg-transparent px-1.5 shadow-none hover:border-border" onSave={(owner_email) => update({ data: { id: task.id, owner_email } })} />;
}
