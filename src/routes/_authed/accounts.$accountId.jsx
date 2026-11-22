import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { base44 } from "@/api/base44Client";
import AccountEditControls from "@/components/account/AccountEditControls";
import AccountFields from "@/components/account/AccountFields";
import { canEditRecord } from "@/lib/permissions";
import AccountTasks from "@/components/account/AccountTasks";
import UsageChart from "@/components/account/UsageChart";
import StatusBadge from "@/components/ui-kit/StatusBadge";
import { LoadingRows } from "@/components/ui-kit/Panel";

export const Route = createFileRoute("/_authed/accounts/$accountId")({
  head: () => ({ meta: [{ title: "Account · Onboarding Tracker" }] }),
  component: AccountDetail,
});

async function loadAccount(id) {
  try {
    return await base44.entities.Account.get(id);
  } catch (err) {
    if (err?.status === 404) return null;
    throw err;
  }
}

function AccountDetail() {
  const { accountId } = Route.useParams();
  const { user } = Route.useRouteContext();
  const { data: account, isPending } = useQuery({ queryKey: ["account", accountId], queryFn: () => loadAccount(accountId) });

  if (isPending) return <LoadingRows rows={6} />;
  if (!account) {
    return (
      <div className="card-surface p-10 text-center">
        <p className="font-medium">Account not found</p>
        <p className="mt-1 text-sm text-muted-foreground">It doesn't exist or you don't have access to it.</p>
        <Link to="/accounts" className="mt-4 inline-block text-sm font-medium text-[#2563EB]">Back to accounts</Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link to="/accounts" className="inline-flex min-h-[44px] items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Accounts
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[clamp(1.25rem,2vw,1.75rem)] font-semibold tracking-tight">{account.account_name}</h1>
          <StatusBadge value={account.stage} tone="blue" />
          <StatusBadge value={account.plan_health} />
          {account.risk_flag && <StatusBadge value="Risk flagged" tone="red" />}
        </div>
        {account.risk_flag && account.risk_reason && <p className="mt-2 text-sm text-[#991B1B]">{account.risk_reason}</p>}
      </div>
      {canEditRecord(user, account) && <AccountEditControls account={account} />}
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="min-w-0 space-y-6 lg:col-span-3">
          <UsageChart account={account} />
          <AccountTasks account={account} editable={canEditRecord(user, account)} />
        </div>
        <div className="min-w-0 lg:col-span-2">
          <AccountFields account={account} />
        </div>
      </div>
    </div>
  );
}