import Panel, { EmptyRow } from "@/components/ui-kit/Panel";
import StatusBadge from "@/components/ui-kit/StatusBadge";
import { formatDate, formatDateTime } from "@/lib/constants";
import { cn } from "@/lib/utils";

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const usd = (v) => (v == null ? "—" : money.format(v));

// ERP credit and payment data (read only, from the ERP sync). Values stay when a sync fails; the subtitle says when they were last synced.
export default function ErpCard({ account: a }) {
  if (!a.erp_customer_number) {
    return <Panel title="ERP" subtitle="Credit and payments"><EmptyRow>No ERP record</EmptyRow></Panel>;
  }
  const overdue = a.erp_overdue_amount > 0;
  const rows = [["Credit limit", usd(a.erp_credit_limit)], ["Open balance", usd(a.erp_open_balance)], ["Last payment", formatDate(a.erp_last_payment_date)]];
  return (
    <Panel title="ERP" subtitle={`Customer ${a.erp_customer_number} · last synced ${formatDateTime(a.erp_synced_at)}`}>
      <div className="grid grid-cols-2 divide-x divide-border border-b border-border">
        <div className="px-4 py-3">
          <p className="text-xs text-muted-foreground">Credit hold</p>
          <div className="mt-1"><StatusBadge value={a.erp_credit_hold ? "On credit hold" : "No"} tone={a.erp_credit_hold ? "red" : "green"} /></div>
        </div>
        <div className="px-4 py-3">
          <p className="text-xs text-muted-foreground">Overdue</p>
          <p className={cn("mt-0.5 text-base font-semibold tabular-nums", overdue && "text-danger-foreground")}>{usd(a.erp_overdue_amount ?? 0)}</p>
          {overdue && a.erp_oldest_overdue_due_date && <p className="text-xs text-muted-foreground">Oldest due {formatDate(a.erp_oldest_overdue_due_date)}</p>}
        </div>
      </div>
      <dl className="divide-y divide-border">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-4 px-4 py-2.5 text-sm">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}