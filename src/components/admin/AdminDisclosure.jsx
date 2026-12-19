import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

// A one-line box that sits under a sync card and opens to show more. highlight tints it when something needs a look.
export default function AdminDisclosure({ label, highlight, children }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={cn("card-surface overflow-hidden", highlight && "border-warning/50")}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={cn("flex min-h-10 w-full items-center gap-2 px-4 py-2 text-left text-sm hover:bg-surface-subtle", highlight && "bg-warning-soft/60 hover:bg-warning-soft")}
      >
        <span className="min-w-0 flex-1 truncate">{label}</span>
        <ChevronDown aria-hidden className={cn("h-4 w-4 shrink-0 text-muted-foreground", open && "rotate-180")} />
      </button>
      {open && <div className="border-t border-border bg-card">{children}</div>}
    </div>
  );
}