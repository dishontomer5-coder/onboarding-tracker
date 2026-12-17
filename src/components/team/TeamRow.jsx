import StatusBadge from "@/components/ui-kit/StatusBadge";
import AccessSelect from "@/components/team/AccessSelect";

const ROLE_TONE = { admin: "blue", lead: "amber", user: "gray" };
const ROLE_OPTIONS = ["admin", "lead", "user"].map((v) => ({ value: v, label: v }));
const TEAM_OPTIONS = [{ value: "", label: "No team" }, { value: "East", label: "East" }, { value: "West", label: "West" }];

export default function TeamRow({ row, isAdmin, onChange }) {
  const editable = isAdmin && !row.pending;
  const pick = (field, options) => (value) => onChange({ member: row, field, value, label: options.find((o) => o.value === value)?.label });
  return (
    <tr className="data-row border-b border-border last:border-0">
      <td className="px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{row.name}</span>
          {row.isSelf && <StatusBadge value="You" tone="blue" />}
          {row.pending && <StatusBadge value="Pending invite" tone="amber" />}
        </div>
      </td>
      {isAdmin && <td className="px-4 py-2.5 text-muted-foreground">{row.email}</td>}
      <td className="px-4 py-2.5">
        {editable && !row.isSelf ? (
          <AccessSelect value={row.role} options={ROLE_OPTIONS} onPick={pick("role", ROLE_OPTIONS)} label={`Role for ${row.name}`} />
        ) : (
          <span title={editable ? "You can't change your own role" : undefined}><StatusBadge value={row.role} tone={ROLE_TONE[row.role]} /></span>
        )}
      </td>
      <td className="px-4 py-2.5">
        {editable ? (
          <AccessSelect value={row.team} options={TEAM_OPTIONS} onPick={pick("team", TEAM_OPTIONS)} label={`Team for ${row.name}`} />
        ) : (
          <span className={row.team ? "" : "text-muted-foreground"}>{row.team || "—"}</span>
        )}
      </td>
      {isAdmin && <td className="px-4 py-2.5 tabular-nums">{row.accounts ?? <span className="text-muted-foreground">—</span>}</td>}
    </tr>
  );
}