import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { base44 } from "@/api/base44Client";
import EditableSelect from "@/components/account/EditableSelect";
import RolloutDatesForm from "@/components/account/RolloutDatesForm";
import { PLAN_HEALTH, STAGES } from "@/lib/constants";
import { moveAccountGroup, updateAccountField } from "@/lib/edit-fns";

const toOptions = (list) => list.map((v) => ({ value: v, label: v }));

export default function AccountEditControls({ account }) {
  const updateField = useServerFn(updateAccountField);
  const moveGroup = useServerFn(moveAccountGroup);
  const { data: groups } = useQuery({
    queryKey: ["monday-groups"],
    queryFn: () => base44.entities.MondayGroup.filter({ is_archived: { $ne: true } }, { sort: "position", limit: 100 }),
  });
  const groupOptions = (groups?.items ?? []).map((g) => ({ value: g.monday_item_id, label: g.title }));

  const row = (label, control) => (
    <div className="flex flex-wrap items-center gap-2">
      <span className="w-20 text-xs font-medium text-muted-foreground">{label}</span>
      {control}
    </div>
  );

  return (
    <div className="card-surface flex flex-wrap gap-x-6 gap-y-3 p-4">
      {row("Stage", <EditableSelect label="Stage" value={account.stage} options={toOptions(STAGES)} onSave={(value) => updateField({ data: { id: account.id, field: "stage", value } })} />)}
      {row("Plan health", <EditableSelect label="Plan health" value={account.plan_health} options={toOptions(PLAN_HEALTH)} onSave={(value) => updateField({ data: { id: account.id, field: "plan_health", value } })} />)}
      {row("Group", <EditableSelect label="Group" value={account.monday_group_id} options={groupOptions} onSave={(group_id) => moveGroup({ data: { id: account.id, group_id } })} />)}
      <div className="w-full"><RolloutDatesForm account={account} /></div>
      <p className="w-full text-xs text-muted-foreground">Changes are saved to Monday.com right away, with a comment showing your name.</p>
    </div>
  );
}