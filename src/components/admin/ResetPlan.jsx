// The reset plan (preview) or what an apply did, as plain lists.
export default function ResetPlan({ plan, result }) {
  if (result) {
    return (
      <div className="space-y-2 text-sm">
        <p className="font-medium">Reset finished. Monday.com sync: {result.syncs?.monday}, HubSpot sync: {result.syncs?.hubspot}.</p>
        <List items={result.done} />
        {result.failed?.length > 0 && (
          <>
            <p className="font-medium text-danger-foreground">Failed ({result.failed.length})</p>
            <List items={result.failed} className="text-danger-foreground" />
          </>
        )}
      </div>
    );
  }
  return (
    <div className="space-y-2 text-sm">
      <p className="font-medium">
        Plan against the baseline: {plan.upstream_deletes} upstream deletion(s)
        {plan.too_many && <span className="text-danger-foreground"> (over the limit of 40, apply is blocked)</span>}
      </p>
      <List items={plan.lines} />
    </div>
  );
}

function List({ items, className = "" }) {
  return (
    <ul className={`max-h-80 list-disc space-y-1 overflow-y-auto pl-5 ${className}`}>
      {items.map((l, i) => <li key={i}>{l}</li>)}
    </ul>
  );
}