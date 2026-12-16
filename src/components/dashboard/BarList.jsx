// Bars are a share of `total` when given (so equal small counts don't all fill the track), else of the largest row.
export default function BarList({ rows, color = "hsl(var(--primary))", total }) {
  const max = Math.max(1, total ?? Math.max(...rows.map((r) => r.count)));
  return (
    <ul className="space-y-3 p-4">
      {rows.map((r) => (
        <li key={r.label} className="space-y-1.5">
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="truncate">{r.label}</span>
            <span className="font-semibold tabular-nums">{r.count}</span>
          </div>
          <div className="h-2 rounded-full bg-muted">
            <div className="h-2 rounded-full transition-all" style={{ width: `${(r.count / max) * 100}%`, backgroundColor: r.color ?? color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}