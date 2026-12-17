import TeamRow from "@/components/team/TeamRow";

export default function TeamTable({ rows, isAdmin, onChange }) {
  const headers = isAdmin ? ["Name", "Email", "Role", "Team", "Accounts visible"] : ["Name", "Role", "Team"];
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs font-medium text-muted-foreground">
            {headers.map((h) => (
              <th key={h} className="whitespace-nowrap px-4 py-2.5 font-medium">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <TeamRow key={r.id} row={r} isAdmin={isAdmin} onChange={onChange} />
          ))}
        </tbody>
      </table>
    </div>
  );
}