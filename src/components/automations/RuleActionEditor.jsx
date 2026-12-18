import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ROLE_OPTIONS } from "@/lib/ruleOptions";

const selectCls = "h-10 w-full rounded-md border border-input bg-card px-3 text-sm focus-ring";
const ACTION_TYPES = [
  ["notify", "Notify in the app"],
  ["email", "Send an email"],
  ["monday_task", "Create a Monday.com task"],
  ["hubspot_note", "Log a HubSpot note"],
];

function FallbackSelect({ value, onChange, noneLabel }) {
  return (
    <select aria-label="If the account has nobody in that role" className={selectCls} value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
      <option value="">If the account has nobody in that role: {noneLabel}</option>
      {ROLE_OPTIONS.map(([r, l]) => <option key={r} value={r}>If the account has nobody in that role: the {l} instead</option>)}
    </select>
  );
}

// One "Then" action in the rule builder. `onRemove` null = it's the only action.
export default function RuleActionEditor({ action: a, onChange, onType, onRemove }) {
  const toggleRole = (r) => onChange({ roles: a.roles.includes(r) ? a.roles.filter((x) => x !== r) : [...a.roles, r] });
  return (
    <div className="space-y-2 rounded-md bg-muted/40 p-3">
      <div className="flex items-center gap-2">
        <select aria-label="Action" className={selectCls} value={a.type} onChange={(e) => onType(e.target.value)}>
          {ACTION_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        {onRemove && <Button type="button" variant="ghost" size="icon" aria-label="Remove action" onClick={onRemove}><Trash2 className="h-4 w-4" /></Button>}
      </div>
      {(a.type === "notify" || a.type === "email") && (
        <>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="text-muted-foreground">To the account's</span>
            {ROLE_OPTIONS.map(([r, l]) => (
              <label key={r} className="flex items-center gap-1.5"><input type="checkbox" checked={a.roles.includes(r)} onChange={() => toggleRole(r)} />{l}</label>
            ))}
          </div>
          <FallbackSelect value={a.fallback_role} onChange={(fallback_role) => onChange({ fallback_role })} noneLabel="skip" />
          <Input aria-label="Title" maxLength={120} value={a.title} onChange={(e) => onChange({ title: e.target.value })} placeholder="Title (default: the rule name)" />
          <Textarea aria-label="Message" maxLength={500} rows={2} value={a.message} onChange={(e) => onChange({ message: e.target.value })} placeholder="Message (default: what changed). You can use {account}, {value}, {task}." />
        </>
      )}
      {a.type === "monday_task" && (
        <>
          <div className="grid gap-2 sm:grid-cols-[1fr_7rem_6rem]">
            <Input aria-label="Task title" required minLength={2} maxLength={200} value={a.title} onChange={(e) => onChange({ title: e.target.value })} placeholder="Task title, e.g. Recovery call for {account}" />
            <select aria-label="Assign to" className={selectCls} value={a.role} onChange={(e) => onChange({ role: e.target.value })}>
              {ROLE_OPTIONS.map(([r, l]) => <option key={r} value={r}>for the {l}</option>)}
            </select>
            <Input aria-label="Due in days" type="number" min="0" max="365" required value={a.due_days} onChange={(e) => onChange({ due_days: e.target.value })} title="Due in this many days" />
          </div>
          <FallbackSelect value={a.fallback_role} onChange={(fallback_role) => onChange({ fallback_role })} noneLabel="the CSM" />
          <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={!!a.one_open} onChange={(e) => onChange({ one_open: e.target.checked })} />Don't add it if this task is already open on the rollout</label>
          <p className="text-xs text-muted-foreground">Added under the account's rollout on Monday.com (skipped if it has none). Due in {a.due_days || 0} days.</p>
        </>
      )}
      {a.type === "hubspot_note" && (
        <Textarea aria-label="Note" maxLength={1000} rows={2} value={a.message} onChange={(e) => onChange({ message: e.target.value })} placeholder="Note text (default: what changed). You can use {account}, {value}, {task}." />
      )}
    </div>
  );
}