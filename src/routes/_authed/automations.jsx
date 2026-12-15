import { createFileRoute } from "@tanstack/react-router";
import RuleList from "@/components/automations/RuleList";
import RunsTable from "@/components/automations/RunsTable";
import DigestNowButton from "@/components/automations/DigestNowButton";

export const Route = createFileRoute("/_authed/automations")({
  head: () => ({ meta: [{ title: "Automations · Onboarding Tracker" }] }),
  component: AutomationsPage,
});

function AutomationsPage() {
  const { user } = Route.useRouteContext();
  const isAdmin = user?.role === "admin";
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[clamp(1.25rem,2vw,1.75rem)] font-semibold tracking-tight">Automations</h1>
        {isAdmin && <DigestNowButton />}
      </div>
      <RuleList isAdmin={isAdmin} />
      <RunsTable />
    </div>
  );
}