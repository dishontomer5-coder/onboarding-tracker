import { createFileRoute } from "@tanstack/react-router";
import TeamRoster from "@/components/team/TeamRoster";

export const Route = createFileRoute("/_authed/team")({
  ssr: false,
  head: () => ({ meta: [{ title: "Team · Onboarding Tracker" }] }),
  component: TeamPage,
});

function TeamPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Team</h1>
        <p className="mt-1 text-sm text-muted-foreground">Everyone using the app, their role and their team.</p>
      </div>
      <TeamRoster />
    </div>
  );
}