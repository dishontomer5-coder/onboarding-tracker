import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import AdminDisclosure from "@/components/admin/AdminDisclosure";
import ErpMatchList from "@/components/admin/ErpMatchList";
import { cn } from "@/lib/utils";

// Live count of ERP rows that match no account, counted from the data on every load.
export default function ErpNeedsMatching() {
  const q = useQuery({
    queryKey: ["erp-match", "count"],
    queryFn: () => base44.entities.ErpAccount.count({ needs_matching: true }),
  });
  const n = q.data ?? 0;
  const label = (
    <span className="inline-flex items-center gap-2">
      <span className="font-medium">Needs matching</span>
      <span className={cn("rounded-full px-2 py-px text-xs font-semibold tabular-nums", n > 0 ? "bg-warning text-primary-foreground" : "bg-muted text-muted-foreground")}>
        {q.isPending ? "…" : n}
      </span>
    </span>
  );
  return (
    <AdminDisclosure label={label} highlight={n > 0}>
      <ErpMatchList />
    </AdminDisclosure>
  );
}