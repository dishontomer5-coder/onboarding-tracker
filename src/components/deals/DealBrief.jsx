import StatusBadge from "@/components/ui-kit/StatusBadge";
import BriefSection from "@/components/deals/BriefSection";
import BriefActivities from "@/components/deals/BriefActivities";
import { daysInStage } from "@/components/deals/DealTile";
import usePeopleNames from "@/hooks/usePeopleNames";
import { formatDate, formatUSD } from "@/lib/constants";
import { STALE_DAYS, dealStatus, riskReasons } from "@/lib/dealRisk";

// Deal, last 2 activities, rollout and money, from the account record the signed-in user can read.
export default function DealBrief({ account: a }) {
  const status = dealStatus(a);
  const days = daysInStage(a);
  const { nameOf } = usePeopleNames();
  return (
    <div className="space-y-5">
      {status === "at_risk" && (
        <div className="rounded-md border border-danger-border bg-danger-subtle px-3 py-2 text-sm text-danger-foreground">
          <p className="font-medium">At risk</p>
          {riskReasons(a).map((r) => <p key={r}>· {r}</p>)}
        </div>
      )}
      {status === "stalled" && (
        <p className="rounded-md bg-warning-soft px-3 py-2 text-sm text-warning-foreground">Stalled: no HubSpot call, meeting or note in {STALE_DAYS} days.</p>
      )}
      <BriefSection title="Deal">
        <p className="font-medium">{a.deal_name ?? "Untitled deal"}</p>
        <p className="text-muted-foreground">{a.deal_stage ?? "No stage"}{days ? ` · ${days}` : ""} · {formatUSD(a.deal_amount)} · closes {formatDate(a.deal_close_date)}</p>
      </BriefSection>
      <BriefSection title="Team">
        <p className="text-muted-foreground">
          AE <span className="font-medium text-foreground">{nameOf(a.ae_email)}</span>
          {" · "}SE <span className="font-medium text-foreground">{nameOf(a.se_email)}</span>
          {" · "}CSM <span className="font-medium text-foreground">{nameOf(a.csm_email)}</span>
        </p>
      </BriefSection>
      <BriefSection title="Last activity">
        <BriefActivities accountId={a.id} />
      </BriefSection>
      <BriefSection title="Rollout">
        {a.has_rollout && a.monday_item_id ? (
          <p className="flex flex-wrap items-center gap-2">
            {a.stage && <StatusBadge value={a.stage} tone="blue" />}
            {a.plan_health && <StatusBadge value={a.plan_health} />}
            <span className="text-muted-foreground">Target go-live {formatDate(a.target_go_live)}</span>
          </p>
        ) : <p className="text-muted-foreground">No rollout yet.</p>}
      </BriefSection>
      <BriefSection title="Money">
        {a.erp_customer_number ? (
          <p className="text-muted-foreground">
            Open balance <span className="font-medium text-foreground">{formatUSD(a.erp_open_balance ?? 0)}</span>
            {" · "}Overdue <span className={a.erp_overdue_amount > 0 ? "font-medium text-danger-foreground" : "font-medium text-foreground"}>{formatUSD(a.erp_overdue_amount ?? 0)}</span>
            {a.erp_overdue_amount > 0 && a.erp_oldest_overdue_due_date ? ` since ${formatDate(a.erp_oldest_overdue_due_date)}` : ""}
            {" · "}Credit hold <span className={a.erp_credit_hold ? "font-medium text-danger-foreground" : "font-medium text-foreground"}>{a.erp_credit_hold ? "Yes" : "No"}</span>
          </p>
        ) : <p className="text-muted-foreground">No ERP record.</p>}
      </BriefSection>
    </div>
  );
}