import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { base44 } from "@/api/base44Client";
import Panel, { EmptyRow, LoadingRows } from "@/components/ui-kit/Panel";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/constants";

const METRICS = [
  ["active_builders", "Active builders"],
  ["members", "Members"],
  ["apps", "Apps"],
  ["message_credits", "Message credits"],
  ["integration_credits", "Integration credits"],
  ["app_visit_credits", "App visit credits"],
  ["in_app_agent_credits", "Agent credits"],
];

export default function UsageChart({ account }) {
  const [metric, setMetric] = useState("active_builders");
  const filter = account.hubspot_company_id ? { hubspot_company_id: account.hubspot_company_id } : { domain: account.domain };
  const hasKey = !!(account.hubspot_company_id || account.domain);
  const { data, isPending } = useQuery({
    queryKey: ["usage", filter],
    enabled: hasKey,
    queryFn: () => base44.entities.UsageWeekly.filter(filter, { sort: "-week_start", limit: 52 }),
  });
  const rows = [...(data?.items ?? [])].reverse();

  return (
    <Panel title="Weekly usage" subtitle={`${rows.length} weeks`}>
      <div className="flex gap-1.5 overflow-x-auto border-b border-border px-4 py-2">
        {METRICS.map(([key, label]) => (
          <button key={key} type="button" onClick={() => setMetric(key)} className={cn("min-h-[36px] shrink-0 rounded-full px-3 text-xs font-medium", metric === key ? "bg-[#2563EB] text-white" : "bg-[#F1F5F9] text-muted-foreground hover:text-foreground")}>
            {label}
          </button>
        ))}
      </div>
      {!hasKey ? <EmptyRow>No usage linked to this account.</EmptyRow> : isPending ? <LoadingRows rows={4} /> : rows.length === 0 ? <EmptyRow>No weekly usage recorded yet.</EmptyRow> : (
        <div className="h-64 p-4">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={rows} margin={{ left: -16, right: 8, top: 8 }}>
              <CartesianGrid stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="week_start" tickFormatter={(v) => formatDate(v).slice(0, 6)} tick={{ fontSize: 12, fill: "#64748B" }} />
              <YAxis tick={{ fontSize: 12, fill: "#64748B" }} allowDecimals={false} />
              <Tooltip labelFormatter={(v) => `Week of ${formatDate(v)}`} />
              <Line type="monotone" dataKey={metric} name={METRICS.find(([k]) => k === metric)[1]} stroke="#2563EB" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </Panel>
  );
}