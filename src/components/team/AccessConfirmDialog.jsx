import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { previewAccessChange, updateAccess } from "@/lib/team-fns";

export default function AccessConfirmDialog({ change, onClose }) {
  const queryClient = useQueryClient();
  const preview = useServerFn(previewAccessChange);
  const save = useServerFn(updateAccess);
  const input = change && { userId: change.member.id, field: change.field, value: change.value };
  const { data, isLoading, error } = useQuery({ queryKey: ["team-preview", input], queryFn: () => preview({ data: input }), enabled: !!change, retry: false, gcTime: 0 });
  const mutation = useMutation({
    mutationFn: () => save({ data: input }),
    onSuccess: () => { toast.success("Access updated"); queryClient.invalidateQueries({ queryKey: ["team"] }); onClose(); },
    onError: (e) => toast.error(e?.message || "Couldn't save the change"),
  });

  const fieldName = change?.field === "role" ? "Role" : "Team";
  const old = data?.oldValue || "No team";
  return (
    <AlertDialog open={!!change} onOpenChange={(o) => !o && !mutation.isPending && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Change {fieldName.toLowerCase()} for {change?.member.name}?</AlertDialogTitle>
          <AlertDialogDescription>Review what this person will see after the change.</AlertDialogDescription>
        </AlertDialogHeader>
        {isLoading ? (
          <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Checking access…</div>
        ) : error ? (
          <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger-foreground">{error.message || "This change isn't allowed."}</p>
        ) : data && (
          <div className="space-y-3 text-sm">
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 rounded-md border border-border bg-surface-subtle p-3">
              <dt className="text-muted-foreground">{fieldName}</dt>
              <dd className="font-medium capitalize">{old} → {change.label}</dd>
              <dt className="text-muted-foreground">Accounts visible</dt>
              <dd className="font-medium tabular-nums">{data.before} → {data.after} <span className="text-muted-foreground">({data.after - data.before >= 0 ? "+" : ""}{data.after - data.before})</span></dd>
            </dl>
            {data.warnings.map((w) => (
              <p key={w} className="flex items-start gap-2 rounded-md bg-warning-soft px-3 py-2 text-warning-foreground"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{w}</p>
            ))}
          </div>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={mutation.isPending}>Cancel</AlertDialogCancel>
          <Button onClick={() => mutation.mutate()} disabled={!data || !!error || mutation.isPending}>
            {mutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Confirm change
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}