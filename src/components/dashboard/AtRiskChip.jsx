import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import AtRiskDealsList from "@/components/dashboard/AtRiskDealsList";

export default function AtRiskChip({ stage, count }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-danger-soft px-2 py-0.5 text-xs font-medium text-danger-foreground transition-colors hover:bg-danger-border"
      >
        <AlertTriangle className="h-3 w-3" />
        {count} at risk
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>At-risk deals in {stage}</DialogTitle>
            <DialogDescription>ERP overdue amount, credit hold, Off track rollout, or no SE on a deal over $100,000.</DialogDescription>
          </DialogHeader>
          {open && <AtRiskDealsList stage={stage} />}
        </DialogContent>
      </Dialog>
    </>
  );
}