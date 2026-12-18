import FilterChip from "@/components/ui-kit/FilterChip";
import { DEAL_STATUSES } from "@/lib/dealRisk";

export default function DealFilters({ status, stage, stages, onChange }) {
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter deals">
      <FilterChip active={!status} onClick={() => onChange({ status: undefined })}>All</FilterChip>
      {Object.entries(DEAL_STATUSES).map(([key, label]) => (
        <FilterChip key={key} active={status === key} onClick={() => onChange({ status: key })}>{label}</FilterChip>
      ))}
      <label className="ml-auto flex items-center gap-2 text-sm text-muted-foreground">
        Stage
        <select
          value={stage ?? ""}
          onChange={(e) => onChange({ stage: e.target.value || undefined })}
          className="h-8 max-w-[14rem] rounded-md border border-input bg-card px-2 text-sm text-foreground focus-ring"
        >
          <option value="">All stages</option>
          {stage && !stages.includes(stage) && <option value={stage}>{stage}</option>}
          {stages.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </label>
    </div>
  );
}