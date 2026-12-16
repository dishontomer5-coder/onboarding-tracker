import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// A select that saves on change: onSave(value) pushes to monday.com, then the app's data reloads.
export default function EditableSelect({ label, value, options, onSave, className = "w-44" }) {
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: onSave,
    onSuccess: (res) => {
      if (res?.error) return toast.error(res.error);
      toast.success(`${label} updated in the app and on Monday.com`);
      ["account", "tasks", "accounts", "dashboard", "timeline"].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] }));
    },
    onError: (err) => toast.error(err.message || `Couldn't update ${label.toLowerCase()}`),
  });

  return (
    <div className="flex min-w-0 items-center gap-2">
      <Select value={value ?? undefined} onValueChange={(v) => v !== value && save.mutate(v)} disabled={save.isPending}>
        <SelectTrigger className={`h-8 text-xs ${className}`} aria-label={label}>
          <SelectValue placeholder={`Set ${label.toLowerCase()}`} />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      {save.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
    </div>
  );
}