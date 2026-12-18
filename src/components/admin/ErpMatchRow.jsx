import { Unlink } from "lucide-react";
import { Button } from "@/components/ui/button";
import AccountPicker from "@/components/admin/AccountPicker";

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

// One ERP row: unmatched rows get an account picker, rows linked by hand show the account and an Unlink button.
export default function ErpMatchRow({ row, accounts, linkedName, onLink, busy }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <div className="min-w-0">
        <p className="text-sm font-medium">{row.company_name ?? "Unnamed customer"}</p>
        <p className="text-xs text-muted-foreground">
          <span className="mono-id">{row.customer_number}</span> · {row.domain ?? "no domain"} · open balance {money.format(row.open_balance ?? 0)}
        </p>
      </div>
      {linkedName ? (
        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Linked to <b className="text-foreground">{linkedName}</b></span>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => onLink(row.id, null)}><Unlink className="h-4 w-4" /> Unlink</Button>
        </div>
      ) : (
        <AccountPicker accounts={accounts} disabled={busy} onPick={(accountId) => onLink(row.id, accountId)} />
      )}
    </li>
  );
}