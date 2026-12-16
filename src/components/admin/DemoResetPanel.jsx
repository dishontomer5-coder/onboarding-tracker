import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import Panel, { LoadingRows } from "@/components/ui-kit/Panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import ResetPlan from "@/components/admin/ResetPlan";
import { getDemoStatus, resetDemo, saveDemoBaseline } from "@/lib/demo-fns";
import { formatDateTime } from "@/lib/constants";

export default function DemoResetPanel() {
  const queryClient = useQueryClient();
  const [plan, setPlan] = useState(null);
  const [result, setResult] = useState(null);
  const [confirm, setConfirm] = useState("");
  const load = useServerFn(getDemoStatus);
  const save = useServerFn(saveDemoBaseline);
  const reset = useServerFn(resetDemo);
  const status = useQuery({ queryKey: ["demo-status"], queryFn: () => load() });
  const done = (res, ok) => (res?.error ? toast.error(res.error) : ok(res));
  const failed = () => toast.error("Something went wrong. Please try again.");

  const saveM = useMutation({ mutationFn: () => save(), onError: failed, onSuccess: (r) => done(r, () => { toast.success("Baseline saved"); setPlan(null); queryClient.invalidateQueries({ queryKey: ["demo-status"] }); }) });
  const previewM = useMutation({ mutationFn: () => reset({ data: { mode: "preview" } }), onError: failed, onSuccess: (r) => done(r, () => { setPlan(r); setResult(null); }) });
  const applyM = useMutation({
    mutationFn: () => reset({ data: { mode: "apply" } }),
    onError: failed,
    onSuccess: (r) => done(r, () => { setResult(r); setPlan(null); setConfirm(""); queryClient.invalidateQueries(); }),
  });
  const busy = saveM.isPending || previewM.isPending || applyM.isPending;
  const b = status.data?.baseline;

  return (
    <Panel title="Demo reset" subtitle="Put Monday.com, HubSpot and the app back to a saved baseline so the demo can be replayed">
      {status.isPending ? <LoadingRows rows={2} /> : (
        <div className="space-y-4 px-4 py-3">
          <p className="text-sm text-muted-foreground">
            {b ? `Baseline saved ${formatDateTime(b.captured_at)}: ${b.counts.items} items, ${b.counts.subitems} subitems, ${b.counts.companies} companies, ${b.counts.notes} notes${b.counts.contacts ? `, ${b.counts.contacts} contacts` : ""}.` : "No baseline saved yet."}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" disabled={busy} onClick={() => saveM.mutate()}>{saveM.isPending ? "Saving…" : "Save baseline"}</Button>
            <Button size="sm" variant="outline" disabled={busy || !b} onClick={() => previewM.mutate()}>{previewM.isPending ? "Building plan…" : "Preview reset"}</Button>
            <Input className="h-8 w-32" placeholder="Type RESET" value={confirm} disabled={!plan} onChange={(e) => setConfirm(e.target.value)} aria-label="Type RESET to confirm" />
            <Button size="sm" variant="destructive" disabled={busy || !plan || plan.too_many || confirm !== "RESET"} onClick={() => applyM.mutate()}>{applyM.isPending ? "Resetting…" : "Apply reset"}</Button>
          </div>
          {(plan || result) && <ResetPlan plan={plan} result={result} />}
        </div>
      )}
    </Panel>
  );
}