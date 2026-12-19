import { useAuth } from "@/lib/AuthContext";
import usePeopleNames from "@/hooks/usePeopleNames";
import { leadsTerritory } from "@/lib/permissions";
import { formatDate, todayISO } from "@/lib/constants";
import { cn } from "@/lib/utils";
import AccountTeamDialog from "@/components/account/AccountTeamDialog";

const DAY = 86400000;
const daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);
const money = (v) => (v == null ? null : v.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }));

function Cell({ label, value, note, tone }) {
  return (
    <div className="min-w-0 px-4 py-3">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-0.5 truncate text-sm font-semibold text-foreground">{value ?? "—"}</p>
      {note && <p className={cn("mt-0.5 text-xs", tone === "red" ? "text-danger-foreground" : tone === "amber" ? "text-warning-foreground" : "text-muted-foreground")}>{note}</p>}
    </div>
  );
}

// The four things an account team checks first: renewal, deal, go-live and who owns the account.
export default function AccountSummary({ account: a }) {
  const { user } = useAuth();
  const { nameOf } = usePeopleNames();
  const today = todayISO();

  let renewalNote = null;
  let renewalTone;
  if (a.deal_close_date && !a.deal_is_closed) {
    const d = daysBetween(today, a.deal_close_date);
    renewalNote = d < 0 ? `Overdue by ${-d} days` : d === 0 ? "Today" : `In ${d} days`;
    renewalTone = d < 0 ? "red" : d <= 90 ? "amber" : undefined;
  } else if (a.deal_is_closed) {
    renewalNote = a.deal_is_closed_won ? "Closed won" : "Closed lost";
  }

  let goLiveNote = null;
  let goLiveTone;
  if (a.target_go_live && a.stage !== "Live") {
    const d = daysBetween(a.target_go_live, today);
    goLiveNote = d > 0 ? `${d} days late` : d === 0 ? "Due today" : `In ${-d} days`;
    goLiveTone = d > 14 ? "red" : d > 0 ? "amber" : undefined;
  } else if (a.stage === "Live") {
    goLiveNote = "Live";
  }

  const canChangeTeam = !!user && (user.role === "admin" || leadsTerritory(user, a.territory)) && !!a.hubspot_record_id && a.in_hubspot !== false;
  const person = (email) => (email ? nameOf(email) : "Unassigned");

  return (
    <section aria-label="Account summary" className="card-surface grid grid-cols-2 divide-border md:grid-cols-4 md:divide-x [&>*:nth-child(n+3)]:border-t [&>*:nth-child(n+3)]:border-border md:[&>*:nth-child(n+3)]:border-t-0">
      <Cell label="Renewal" value={a.deal_close_date ? formatDate(a.deal_close_date) : null} note={renewalNote} tone={renewalTone} />
      <Cell label="Deal" value={money(a.deal_amount)} note={a.deal_stage} />
      <Cell label="Target go-live" value={a.has_rollout ? formatDate(a.target_go_live) : "No rollout"} note={a.has_rollout ? goLiveNote : null} tone={goLiveTone} />
      <div className="min-w-0 px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-muted-foreground">Account team</p>
          {canChangeTeam && <AccountTeamDialog account={a} />}
        </div>
        <dl className="mt-0.5 space-y-0.5 text-sm">
          {[["CSM", a.csm_email], ["AE", a.ae_email], ["SE", a.se_email]].map(([role, email]) => (
            <div key={role} className="flex gap-2">
              <dt className="w-8 shrink-0 text-xs leading-5 text-muted-foreground">{role}</dt>
              <dd className="truncate font-medium">{person(email)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}