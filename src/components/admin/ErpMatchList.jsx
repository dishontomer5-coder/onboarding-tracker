import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { EmptyRow, LoadingRows } from "@/components/ui-kit/Panel";
import ErpMatchRow from "@/components/admin/ErpMatchRow";
import { linkErpAccount } from "@/lib/erp-fns";

const SectionLabel = ({ children }) => <p className="border-y border-border bg-surface-subtle px-4 py-2 text-xs font-medium text-muted-foreground">{children}</p>;

// Admin only: ERP rows that match no account by domain, plus rows an admin linked by hand.
export default function ErpMatchList() {
  const queryClient = useQueryClient();
  const link = useServerFn(linkErpAccount);
  const q = useQuery({
    queryKey: ["erp-match", "list"],
    queryFn: async () => {
      const [open, manual, accounts] = await Promise.all([
        base44.entities.ErpAccount.filter({ needs_matching: true }, { sort: "company_name", limit: 200 }),
        base44.entities.ErpAccount.filter({ match_type: "manual" }, { sort: "company_name", limit: 200 }),
        base44.entities.Account.filter({}, { sort: "account_name", limit: 500 }),
      ]);
      return { open: open.items, manual: manual.items, accounts: accounts.items };
    },
  });
  const mutation = useMutation({
    mutationFn: ({ erp_id, account_id }) => link({ data: { erp_id, account_id } }),
    onSuccess: (res, vars) => {
      if (res?.error) return toast.error(res.error);
      toast.success(vars.account_id ? "ERP record linked" : "Link removed");
      ["erp-match", "account", "accounts", "dashboard"].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] }));
    },
    onError: () => toast.error("Couldn't save. Nothing was changed."),
  });
  const onLink = (erp_id, account_id) => mutation.mutate({ erp_id, account_id });
  const { open = [], manual = [], accounts = [] } = q.data ?? {};
  const nameOf = (id) => accounts.find((a) => a.id === id)?.account_name ?? "an account";

  if (q.isPending) return <LoadingRows rows={2} />;
  return (
    <>
      <p className="px-4 py-2 text-xs text-muted-foreground">ERP rows whose domain matches no account. Links made here are kept on every sync.</p>
      {open.length === 0 ? <EmptyRow>Every ERP row matches an account.</EmptyRow> : (
        <ul className="divide-y divide-border border-t border-border">{open.map((r) => <ErpMatchRow key={r.id} row={r} accounts={accounts} onLink={onLink} busy={mutation.isPending} />)}</ul>
      )}
      <SectionLabel>Linked by hand</SectionLabel>
      {manual.length === 0 ? <p className="px-4 py-3 text-sm text-muted-foreground">No accounts linked by hand yet.</p> : (
        <ul className="divide-y divide-border">{manual.map((r) => <ErpMatchRow key={r.id} row={r} linkedName={nameOf(r.matched_account_id)} onLink={onLink} busy={mutation.isPending} />)}</ul>
      )}
    </>
  );
}