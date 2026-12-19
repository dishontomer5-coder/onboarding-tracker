import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { base44 } from "@/api/base44Client";
import AccountEditControls from "@/components/account/AccountEditControls";
import AccountFields from "@/components/account/AccountFields";
import BriefMeButton from "@/components/account/BriefMeButton";
import { canEditDeal, canEditRecord, readsAll } from "@/lib/permissions";
import StartRolloutButton from "@/components/account/StartRolloutButton";
import LogNoteBox from "@/components/account/LogNoteBox";
import ActivityTimeline from "@/components/account/ActivityTimeline";
import DealCard from "@/components/account/DealCard";
import ErpCard from "@/components/account/ErpCard";
import AccountTasks from "@/components/account/AccountTasks";
import AccountSummary from "@/components/account/AccountSummary";
import ContactsPanel from "@/components/account/ContactsPanel";
import StatusBadge from "@/components/ui-kit/StatusBadge";
import { ErrorState, LoadingRows } from "@/components/ui-kit/Panel";

export const Route = createFileRoute("/_authed/accounts/$accountId")({
  head: () => ({ meta: [{ title: "Account · Ridgeline CRM" }] }),
  validateSearch: s => ({ full: s.full === true || s.full === 'true' ? true : undefined }),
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

function BackLink() {
  return (
    <Link to="/accounts" className="inline-flex min-h-[44px] items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
      <ArrowLeft className="h-4 w-4" /> Accounts
    </Link>
  );
}

import MobileBrief from '@/components/mobile/MobileBrief';
import { useIsMobile } from '@/hooks/use-mobile';

function AccountDetail() {
  const phone = useIsMobile();
  const { full } = Route.useSearch();
  const { accountId } = Route.useParams();
  const { user } = Route.useRouteContext();
  const { data: account, isPending, isLoadingError, refetch } = useQuery({ queryKey: ["account", accountId], queryFn: () => loadAccount(accountId) });

  if (isPending) return <LoadingRows rows={6} />;
  if (isLoadingError) {
    return (
      <div className="space-y-4">
        <BackLink />
        <div className="card-surface"><ErrorState title="Couldn't load this account" onRetry={() => refetch()} /></div>
      </div>
    );
  }
  if (!account) {
    return (
      <div className="card-surface p-10 text-center">
        <p className="font-medium">Account not found</p>
        <p className="mt-1 text-sm text-muted-foreground">It doesn't exist or you don't have access to it.</p>
        <Link to="/accounts" className="mt-4 inline-block text-sm font-medium text-primary hover:underline">Back to accounts</Link>
      </div>
    );
  }

  const canEdit = canEditRecord(user, account);
  if (phone && !full) return <MobileBrief key={account.id} account={account} editable={canEdit} />;
  const hasRollout = !!account.has_rollout && !!account.monday_item_id;

  return (
    <div className="space-y-6">
      <div>
        <BackLink />
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex min-w-0 max-w-full items-center gap-2.5">
            <h1 className="page-title min-w-0 break-words">{account.account_name}</h1>
            <BriefMeButton accountName={account.account_name} />
          </div>
          {hasRollout ? (
            <>
              {account.stage && <StatusBadge value={account.stage} tone="blue" />}
              {account.plan_health && <StatusBadge value={account.plan_health} />}
            </>
          ) : (
            <StatusBadge value={account.deal_is_closed_won ? "Signed · no rollout" : account.deal_stage ? `Deal: ${account.deal_stage}` : "No rollout"} tone="gray" />
          )}
          {account.attention_flag && <StatusBadge value="Needs attention" tone="red" />}
        </div>
        {account.attention_flag && account.attention_reason && <p className="mt-2 text-sm text-danger-foreground">{account.attention_reason}</p>}
      </div>
      <AccountSummary account={account} />
      {canEdit && hasRollout && <AccountEditControls account={account} />}
      {canEdit && !hasRollout && <StartRolloutButton account={account} />}
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="min-w-0 space-y-6 lg:col-span-3">
          <AccountTasks key={account.id} account={account} editable={canEdit && hasRollout} />
          {canEdit && <LogNoteBox key={account.id} account={account} />}
          <ActivityTimeline account={account} />
        </div>
        <div className="min-w-0 space-y-6 lg:col-span-2">
          <ContactsPanel account={account} editable={canEdit} />
          {canEditDeal(user, account) && account.hubspot_deal_id && <DealCard account={account} />}
          <ErpCard account={account} />
          <AccountFields account={account} showTechnical={readsAll(user)} />
        </div>
      </div>
    </div>
  );
}