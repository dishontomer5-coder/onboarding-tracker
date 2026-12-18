export default function BriefSection({ title, children }) {
  return (
    <section className="space-y-1.5">
      <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{title}</h3>
      <div className="text-sm text-foreground">{children}</div>
    </section>
  );
}