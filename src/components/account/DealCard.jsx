import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import Panel from "@/components/ui-kit/Panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import useAccountAction from "@/hooks/useAccountAction";
import { getDealStages, updateDeal } from "@/lib/deal-fns";

const initial = (a) => ({ stage: a.deal_stage ?? "", amount: a.deal_amount ?? "", close_date: a.deal_close_date ?? "" });

export default function DealCard({ account }) {
  const loadStages = useServerFn(getDealStages);
  const stagesQ = useQuery({ queryKey: ["deal-stages", account.id], queryFn: () => loadStages({ data: { id: account.id } }) });
  const save = useAccountAction(updateDeal, "Deal updated in HubSpot");
  const [form, setForm] = useState(initial(account));
  useEffect(() => setForm(initial(account)), [account.deal_stage, account.deal_amount, account.deal_close_date]);

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const submit = (e) => {
    e.preventDefault();
    save.mutate({
      id: account.id,
      stage: form.stage || undefined,
      amount: form.amount === "" ? undefined : Number(form.amount),
      close_date: form.close_date || undefined,
    });
  };
  const stages = stagesQ.data?.stages ?? (account.deal_stage ? [account.deal_stage] : []);

  return (
    <Panel title="Deal" subtitle={account.deal_name ?? "HubSpot deal"}>
      <form onSubmit={submit} className="space-y-3 p-4">
        <label className="block space-y-1 text-xs font-medium text-muted-foreground">
          Stage
          <Select value={form.stage || undefined} onValueChange={set("stage")} disabled={save.isPending}>
            <SelectTrigger className="h-9 text-sm text-foreground"><SelectValue placeholder="Pick a stage" /></SelectTrigger>
            <SelectContent>{stages.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
          </Select>
          {stagesQ.data?.error && <span className="text-danger-foreground">{stagesQ.data.error}</span>}
        </label>
        <label className="block space-y-1 text-xs font-medium text-muted-foreground">
          Amount
          <Input type="number" min="0" step="any" value={form.amount} onChange={(e) => set("amount")(e.target.value)} disabled={save.isPending} className="text-foreground" />
        </label>
        <label className="block space-y-1 text-xs font-medium text-muted-foreground">
          Close date
          <Input type="date" value={form.close_date} onChange={(e) => set("close_date")(e.target.value)} disabled={save.isPending} className="text-foreground" />
        </label>
        <Button type="submit" size="sm" disabled={save.isPending}>
          {save.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
          {save.isPending ? "Saving…" : "Save to HubSpot"}
        </Button>
      </form>
    </Panel>
  );
}