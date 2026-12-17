import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// Radix Select can't hold "", so an empty value travels as "none".
const NONE = "none";

export default function AccessSelect({ value, options, onPick, label }) {
  return (
    <Select value={value || NONE} onValueChange={(v) => v !== (value || NONE) && onPick(v === NONE ? "" : v)}>
      <SelectTrigger aria-label={label} className="h-8 w-32 capitalize">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value || NONE} value={o.value || NONE} className="capitalize">
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}