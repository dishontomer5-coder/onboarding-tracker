import { TrendingUp } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { formatUSD, teamContext } from "@/lib/constants";

const plural = (n) => `${n} ${n === 1 ? "deal" : "deals"}`;

// One line for the signed-in person: open pipeline and how much of it is at risk.
export default function PipelineSummary({ rows, risk, loading }) {
  const { user } = useAuth();
  const total = rows.reduce((sum, r) => sum + r.amount, 0);
  const count = rows.reduce((sum, r) => sum + r.count, 0);
  const scope = !user || user.role === "user" ? "Your open pipeline" : `Open pipeline (${teamContext(user)})`;

  return (
    <div className="card-surface flex items-center gap-2.5 px-4 py-3 text-sm">
      <TrendingUp className="h-4 w-4 shrink-0 text-primary" />
      {loading ? (
        <span className="h-4 w-80 max-w-full animate-pulse rounded bg-muted" />
      ) : count === 0 ? (
        <p className="text-muted-foreground">{scope}: no open deals.</p>
      ) : (
        <p className="min-w-0">
          <span className="text-muted-foreground">{scope}: </span>
          <span className="font-semibold tabular-nums">{formatUSD(total)}</span>
          <span className="text-muted-foreground"> across {plural(count)} · </span>
          {risk.count > 0 ? (
            <span className="font-semibold text-danger-foreground tabular-nums">{formatUSD(risk.amount)} at risk ({plural(risk.count)})</span>
          ) : (
            <span className="text-success-foreground">nothing at risk</span>
          )}
        </p>
      )}
    </div>
  );
}