import { useServerFn } from "@tanstack/react-start";
import EditableSelect from "@/components/account/EditableSelect";
import usePeopleNames from "@/hooks/usePeopleNames";
import { updateTask } from "@/lib/edit-fns";

// A task can go to anyone on the account team; the choice is written to the Monday.com subitem.
export default function TaskOwnerControl({ task, account, editable }) {
  const update = useServerFn(updateTask);
  const { nameOf } = usePeopleNames();
  const owner = task.owner_email?.toLowerCase() ?? null;
  if (!editable) return <span>{nameOf(task.owner_email)}</span>;
  const team = [["CSM", account.csm_email], ["AE", account.ae_email], ["SE", account.se_email]]
    .filter(([, e]) => e)
    .map(([role, e]) => ({ value: e.toLowerCase(), label: `${nameOf(e)} · ${role}` }));
  const seen = new Set();
  const options = team.filter((o) => !seen.has(o.value) && seen.add(o.value));
  if (owner && !seen.has(owner)) options.push({ value: owner, label: nameOf(owner) });
  return <EditableSelect label="Owner" value={owner} options={options} className="h-7 w-full max-w-[12rem] border-transparent bg-transparent px-1.5 shadow-none hover:border-border" onSave={(owner_email) => update({ data: { id: task.id, owner_email } })} />;
}