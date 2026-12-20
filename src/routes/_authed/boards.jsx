import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { DragDropContext, Draggable, Droppable } from "@hello-pangea/dnd";
import { AlertTriangle, GripVertical, MoreHorizontal } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { ErrorState, LoadingRows } from "@/components/ui-kit/Panel";
import StatusBadge from "@/components/ui-kit/StatusBadge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useAuth } from "@/lib/AuthContext";
import { STAGES, formatDate, todayISO } from "@/lib/constants";
import { getDealStages, updateDeal } from "@/lib/deal-fns";
import { updateAccountField } from "@/lib/edit-fns";
import usePeopleNames from "@/hooks/usePeopleNames";
import { canEditDeal, canEditRecord } from "@/lib/permissions";
import { cn } from "@/lib/utils";

import PhoneList from '@/components/mobile/PhoneList';

const BOARDS = { rollouts: "Rollouts", deals: "Deal pipeline" };

export const Route = createFileRoute("/_authed/boards")({
  validateSearch: (s) => ({ board: s.board === "deals" ? "deals" : undefined }),
  head: () => ({ meta: [{ title: "Boards · Ridgeline CRM" }] }),
  component: BoardsPage,
});

const money = (v) => (v == null ? "" : v.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }));
const isClosing = (label) => /closed/i.test(label ?? "");

function BoardsPage() {
  const { board = "rollouts" } = Route.useSearch();
  const navigate = useNavigate();
  const accountsQ = useQuery({
    queryKey: ["accounts", "boards"],
    queryFn: async () => (await base44.entities.Account.filter({}, { sort: "account_name", limit: 200 })).items,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="page-title">Boards</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {board === "deals" ? "Drag a deal to change its stage in HubSpot." : "Drag a rollout to change its stage on Monday.com."}
          </p>
        </div>
        <div className="inline-flex rounded-md border border-border bg-card p-0.5" role="tablist" aria-label="Board">
          {Object.entries(BOARDS).map(([k, label]) => (
            <button key={k} role="tab" aria-selected={board === k} type="button" onClick={() => navigate({ to: "/boards", search: { board: k === "deals" ? "deals" : undefined } })}
              className={cn("h-8 rounded px-3 text-sm font-medium transition-colors", board === k ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
              {label}
            </button>
          ))}
        </div>
      </div>
      {accountsQ.isLoadingError ? <ErrorState title="Couldn't load accounts" onRetry={() => accountsQ.refetch()} /> : accountsQ.isPending ? <div className="card-surface"><LoadingRows rows={5} /></div> : board === "deals" ? (
        <DealBoard accounts={accountsQ.data} />
      ) : (
        <RolloutBoard accounts={accountsQ.data} />
      )}
    </div>
  );
}

function useOptimistic(accounts, field) {
  const [moved, setMoved] = useState({});
  useEffect(() => setMoved({}), [accounts]);
  const valueOf = (a) => moved[a.id] ?? a[field];
  return [valueOf, (id, v) => setMoved((m) => ({ ...m, [id]: v })), (id) => setMoved((m) => { const n = { ...m }; delete n[id]; return n; })];
}

function Board({ columns, cardsFor, onMove, renderCard, canDrag }) {
  return (
    <DragDropContext onDragEnd={(r) => r.destination && r.destination.droppableId !== r.source.droppableId && onMove(r.draggableId, r.destination.droppableId)}>
      <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-3">
        {columns.map((col) => {
          const cards = cardsFor(col);
          return (
            <Droppable droppableId={col} key={col}>
              {(p, s) => (
                <section ref={p.innerRef} {...p.droppableProps} aria-label={col}
                  className={cn("flex w-64 shrink-0 flex-col rounded-md border border-border bg-surface-subtle transition-colors", s.isDraggingOver && "border-primary bg-primary-soft/50")}>
                  <header className="flex items-center justify-between border-b border-border px-3 py-2">
                    <h2 className="truncate text-sm font-semibold">{col}</h2>
                    <span className="rounded-full bg-muted px-2 text-xs tabular-nums text-muted-foreground">{cards.length}</span>
                  </header>
                  <div className="flex min-h-24 flex-1 flex-col gap-2 p-2">
                    <PhoneList items={cards}>{visible => visible.map((a, i) => (
                      <Draggable draggableId={a.id} index={i} key={a.id} isDragDisabled={!canDrag(a)}>
                        {(dp, ds) => (
                          <div ref={dp.innerRef} {...dp.draggableProps} {...dp.dragHandleProps}
                            className={cn("card-surface group px-3 py-2.5", ds.isDragging && "shadow-pop ring-2 ring-primary/30", canDrag(a) && "cursor-grab active:cursor-grabbing")}>
                            {renderCard(a, col)}
                          </div>
                        )}
                      </Draggable>
                    ))}</PhoneList>
                    {p.placeholder}
                    {cards.length === 0 && <p className="px-1 py-4 text-center text-xs text-muted-foreground">Nothing here</p>}
                  </div>
                </section>
              )}
            </Droppable>
          );
        })}
      </div>
    </DragDropContext>
  );
}

// Title row; when the card can move, a "Move to" menu does the same as dragging (keyboard, phone, no drag needed).
function CardTitle({ a, draggable, columns, current, onMove }) {
  return (
    <div className="flex items-start gap-1.5">
      {draggable && <GripVertical className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground/60 group-hover:text-muted-foreground" aria-hidden />}
      <Link to="/accounts/$accountId" params={{ accountId: a.id }} className="min-w-0 flex-1 truncate text-sm font-medium text-foreground hover:text-primary hover:underline" onClick={(e) => e.stopPropagation()}>
        {a.account_name}
      </Link>
      {a.attention_flag && <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-danger" aria-label="Needs attention" />}
      {draggable && (
        <DropdownMenu>
          <DropdownMenuTrigger className="-mr-1 -mt-0.5 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label={`Move ${a.account_name}`}>
            <MoreHorizontal className="h-4 w-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel className="text-xs text-muted-foreground">Move to</DropdownMenuLabel>
            {columns.filter((c) => c !== current).map((c) => <DropdownMenuItem key={c} onSelect={() => onMove(a.id, c)}>{c}</DropdownMenuItem>)}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}

function RolloutBoard({ accounts }) {
  const { user } = useAuth();
  const { nameOf } = usePeopleNames();
  const queryClient = useQueryClient();
  const update = useServerFn(updateAccountField);
  const rollouts = useMemo(() => accounts.filter((a) => a.has_rollout && a.monday_item_id), [accounts]);
  const [stageOf, setStage, undo] = useOptimistic(rollouts, "stage");
  const today = todayISO();

  const move = async (id, stage) => {
    const a = rollouts.find((x) => x.id === id);
    setStage(id, stage);
    try {
      const res = await update({ data: { id, field: "stage", value: stage } });
      if (res?.error) throw new Error(res.error);
      toast.success(`${a.account_name} moved to ${stage} on Monday.com`);
      ["accounts", "account", "dashboard", "timeline"].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] }));
    } catch (e) {
      undo(id);
      toast.error(e.message || "Couldn't move it on Monday.com. Nothing was changed.");
    }
  };

  const noRollout = accounts.filter((a) => !a.has_rollout && a.in_hubspot !== false && a.deal_is_closed_won);
  return (
    <div className="space-y-3">
      <Board
        columns={STAGES}
        cardsFor={(col) => rollouts.filter((a) => stageOf(a) === col)}
        canDrag={(a) => canEditRecord(user, a)}
        onMove={move}
        renderCard={(a) => {
          const late = a.target_go_live && a.target_go_live < today && stageOf(a) !== "Live";
          return (
            <>
              <CardTitle a={a} draggable={canEditRecord(user, a)} columns={STAGES} current={stageOf(a)} onMove={move} />
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <StatusBadge value={a.plan_health} />
                {a.target_go_live && <span className={cn("text-xs", late ? "font-medium text-danger-foreground" : "text-muted-foreground")}>Go-live {formatDate(a.target_go_live)}</span>}
              </div>
              <p className="mt-1.5 truncate text-xs text-muted-foreground">CSM: {a.csm_email ? nameOf(a.csm_email) : "Unassigned"}</p>
            </>
          );
        }}
      />
      {noRollout.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Signed but no rollout yet:{" "}
          <PhoneList items={noRollout}>{visible => visible.map((a, i) => (
            <span key={a.id}>{i > 0 && ", "}<Link to="/accounts/$accountId" params={{ accountId: a.id }} className="text-primary hover:underline">{a.account_name}</Link></span>
          ))}</PhoneList>
          . Open the account to start one.
        </p>
      )}
    </div>
  );
}

function DealBoard({ accounts }) {
  const { user } = useAuth();
  const { nameOf } = usePeopleNames();
  const queryClient = useQueryClient();
  const update = useServerFn(updateDeal);
  const loadStages = useServerFn(getDealStages);
  const deals = useMemo(() => accounts.filter((a) => a.hubspot_deal_id), [accounts]);
  const probe = deals.find((a) => canEditDeal(user, a));
  const stagesQ = useQuery({
    queryKey: ["deal-stages", probe?.id ?? "none"],
    enabled: !!probe,
    staleTime: 10 * 60 * 1000,
    queryFn: async () => (await loadStages({ data: { id: probe.id } }))?.stages ?? null,
  });
  const [stageOf, setStage, undo] = useOptimistic(deals, "deal_stage");
  const [confirm, setConfirm] = useState(null);

  // Pipeline order from HubSpot when available; any stage only seen on a deal is added at the end.
  const columns = useMemo(() => {
    const seen = [...new Set(deals.map((a) => a.deal_stage).filter(Boolean))];
    const base = stagesQ.data ?? seen;
    return [...base, ...seen.filter((s) => !base.includes(s))];
  }, [stagesQ.data, deals]);

  const save = async (id, stage) => {
    const a = deals.find((x) => x.id === id);
    setStage(id, stage);
    try {
      const res = await update({ data: { id, stage } });
      if (res?.error) throw new Error(res.error);
      toast.success(`${a.account_name} moved to ${stage} in HubSpot`, res?.automation ? { description: `${res.automation}: Monday.com item and template tasks created, account team notified.` } : undefined);
      ["accounts", "account", "dashboard", "timeline", "tasks", "all-tasks"].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] }));
    } catch (e) {
      undo(id);
      toast.error(e.message || "Couldn't update the deal in HubSpot. Nothing was changed.");
    }
  };
  const move = (id, stage) => (isClosing(stage) ? setConfirm({ id, stage }) : save(id, stage));
  const pending = confirm && deals.find((a) => a.id === confirm.id);
  const won = confirm && /won/i.test(confirm.stage);

  if (probe && stagesQ.isPending) return <div className="card-surface"><LoadingRows rows={4} /></div>;
  return (
    <>
      <Board
        columns={columns}
        cardsFor={(col) => deals.filter((a) => stageOf(a) === col)}
        canDrag={(a) => canEditDeal(user, a) && !a.deal_is_closed}
        onMove={move}
        renderCard={(a) => (
          <>
            <CardTitle a={a} draggable={canEditDeal(user, a) && !a.deal_is_closed} columns={columns} current={stageOf(a)} onMove={move} />
            <p className="mt-1.5 text-sm font-semibold tabular-nums">{money(a.deal_amount)}</p>
            <div className="mt-1 flex flex-wrap gap-x-2 text-xs text-muted-foreground">
              {a.deal_close_date && <span>Close {formatDate(a.deal_close_date)}</span>}
              <span>AE: {a.ae_email ? nameOf(a.ae_email) : "Unassigned"}</span>
            </div>
          </>
        )}
      />
      {!probe && <p className="text-sm text-muted-foreground">Only the account's AE, a team lead or an admin can move deals.</p>}
      <AlertDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Move {pending?.account_name} to {confirm?.stage}?</AlertDialogTitle>
            <AlertDialogDescription>
              {won
                ? "This updates the deal in HubSpot and starts the onboarding rollout: a Monday.com item with the template tasks is created and the account team is notified."
                : "This closes the deal in HubSpot."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => { const c = confirm; setConfirm(null); save(c.id, c.stage); }}>Move to {confirm?.stage}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}