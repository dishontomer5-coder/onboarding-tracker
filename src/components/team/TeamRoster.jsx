import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Search } from "lucide-react";
import Panel, { EmptyRow, ErrorState, LoadingRows } from "@/components/ui-kit/Panel";
import { Input } from "@/components/ui/input";
import TeamTable from "@/components/team/TeamTable";
import AccessConfirmDialog from "@/components/team/AccessConfirmDialog";
import { listTeam } from "@/lib/team-fns";

export default function TeamRoster() {
  const fetchTeam = useServerFn(listTeam);
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["team"], queryFn: () => fetchTeam() });
  const [search, setSearch] = useState("");
  const [change, setChange] = useState(null);

  const q = search.trim().toLowerCase();
  const rows = (data?.rows ?? []).filter((r) => !q || [r.name, r.email, r.team, r.role].some((v) => v?.toLowerCase().includes(q)));
  const active = data?.rows.filter((r) => !r.pending).length ?? 0;
  const pending = (data?.rows.length ?? 0) - active;

  return (
    <Panel
      title="Members"
      subtitle={data ? `${active} active${pending ? ` · ${pending} pending invite${pending > 1 ? "s" : ""}` : ""}` : "Loading…"}
      action={
        <div className="relative w-56 max-w-full">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search people" aria-label="Search people" className="h-8 pl-8" />
        </div>
      }
    >
      {isLoading ? (
        <LoadingRows rows={5} />
      ) : isError ? (
        <ErrorState title="Couldn't load the team" onRetry={refetch} />
      ) : rows.length === 0 ? (
        <EmptyRow>{q ? "No one matches your search." : "No members yet."}</EmptyRow>
      ) : (
        <TeamTable rows={rows} isAdmin={data.isAdmin} onChange={setChange} />
      )}
      <AccessConfirmDialog change={change} onClose={() => setChange(null)} />
    </Panel>
  );
}