import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, NotebookPen, Sparkles } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import LogNoteBox from "@/components/account/LogNoteBox";
import AssignSeDialog from "@/components/deals/AssignSeDialog";
import DealBrief from "@/components/deals/DealBrief";
import { useAssistant } from "@/lib/AssistantContext";
import { useAuth } from "@/lib/AuthContext";
import { formatUSD } from "@/lib/constants";
import { canEditRecord, leadsTerritory } from "@/lib/permissions";

const loadAccount = (id) => base44.entities.Account.get(id).catch((e) => { if (e?.status === 404) return null; throw e; });

export default function DealSheet({ account, open, onClose }) {
  const { user } = useAuth();
  const { ask } = useAssistant();
  const [noting, setNoting] = useState(false);
  // Fresh copy, so a new SE or note shows here right after saving.
  const q = useQuery({ queryKey: ["account", account?.id], enabled: !!account, queryFn: () => loadAccount(account.id), placeholderData: account });
  const a = q.data ?? account;
  const close = () => { onClose(); setNoting(false); };

  return (
    <Sheet open={open} onOpenChange={(o) => !o && close()}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
        {a && (
          <>
            <SheetHeader className="border-b border-border px-5 py-4 pr-12 text-left">
              <SheetTitle className="text-base">{a.deal_name ?? "Untitled deal"}</SheetTitle>
              <SheetDescription>{a.account_name} · {formatUSD(a.deal_amount)}</SheetDescription>
            </SheetHeader>
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
              <DealBrief account={a} />
              {noting && <LogNoteBox account={a} />}
            </div>
            <div className="flex flex-wrap gap-2 border-t border-border bg-card p-4">
              <Button asChild variant="outline" size="sm">
                <Link to="/accounts/$accountId" params={{ accountId: a.id }}><ArrowUpRight className="mr-1.5 h-3.5 w-3.5" />Open account</Link>
              </Button>
              {canEditRecord(user, a) && (
                <Button type="button" variant={noting ? "secondary" : "outline"} size="sm" onClick={() => setNoting((v) => !v)} aria-expanded={noting}>
                  <NotebookPen className="mr-1.5 h-3.5 w-3.5" />Log note
                </Button>
              )}
              {(user?.role === "admin" || leadsTerritory(user, a.territory)) && <AssignSeDialog account={a} />}
              <Button type="button" size="sm" className="bg-ai text-ai-foreground hover:bg-ai/90" onClick={() => { close(); ask(`Brief me on ${a.account_name}`); }}>
                <Sparkles className="mr-1.5 h-3.5 w-3.5" />Ask AI about this deal
              </Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}