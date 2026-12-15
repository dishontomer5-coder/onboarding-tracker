import { AlertCircle, RotateCw } from "lucide-react";
import { cn } from "@/lib/utils";

export default function Panel({ title, subtitle, action, children, className }) {
  return (
    <section className={cn("card-surface min-w-0", className)}>
      <header className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

export function EmptyRow({ children }) {
  return <p className="px-4 py-8 text-center text-sm text-muted-foreground">{children}</p>;
}

// A load failed: say so plainly (never show an empty list instead) and offer a retry.
export function ErrorState({ title = "Couldn't load this", message = "Something went wrong while loading. Your data is safe.", onRetry, className }) {
  return (
    <div role="alert" className={cn("flex flex-col items-center gap-2 px-4 py-8 text-center", className)}>
      <AlertCircle className="h-6 w-6 text-danger" />
      <p className="text-sm font-medium text-foreground">{title}</p>
      <p className="max-w-sm text-xs text-muted-foreground">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="mt-1 inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted">
          <RotateCw className="h-3.5 w-3.5" /> Try again
        </button>
      )}
    </div>
  );
}

export function LoadingRows({ rows = 3 }) {
  return (
    <div className="space-y-2 p-4">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-8 animate-pulse rounded bg-muted" />
      ))}
    </div>
  );
}