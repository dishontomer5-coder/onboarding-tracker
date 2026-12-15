import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Mail } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { runOverdueDigestNow } from "@/lib/automation-fns";

export default function DigestNowButton() {
  const queryClient = useQueryClient();
  const run = useServerFn(runOverdueDigestNow);
  const mutation = useMutation({
    mutationFn: () => run(),
    onSuccess: (res) => {
      toast.success(`Overdue digest ran for ${res.owners} owner(s)`);
      ["automation-runs", "notifications"].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] }));
    },
    onError: () => toast.error("Couldn't run the digest."),
  });
  return (
    <Button size="sm" variant="outline" onClick={() => mutation.mutate()} disabled={mutation.isPending}>
      <Mail className="h-4 w-4" />
      {mutation.isPending ? "Running…" : "Run overdue digest now"}
    </Button>
  );
}