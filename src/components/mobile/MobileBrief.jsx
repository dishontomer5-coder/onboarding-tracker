import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowUpRight, NotebookPen, Sparkles } from 'lucide-react';
import BriefActivities from '@/components/deals/BriefActivities';
import LogNoteBox from '@/components/account/LogNoteBox';
import { Button } from '@/components/ui/button';
import { useAssistant } from '@/lib/AssistantContext';
import { formatDate, formatUSD } from '@/lib/constants';

function nextStep(a) {
  if (a.erp_credit_hold) return 'Ask finance what’s needed to lift the credit hold.';
  if (a.erp_overdue_amount > 0) return 'Confirm a payment date for the overdue balance.';
  if (a.plan_health === 'Off track' || a.plan_health === 'At risk') return 'Agree on a recovery plan with the rollout owner.';
  if (!a.deal_is_closed && a.deal_amount > 100000 && !a.se_email) return 'Arrange SE coverage for this deal.';
  if (a.deal_is_closed_won && !a.has_rollout) return 'Schedule a rollout kickoff.';
  return a.has_rollout && a.stage !== 'Live' ? 'Confirm the next rollout milestone.' : 'Schedule a customer check-in.';
}

export default function MobileBrief({ account: a, editable, embedded }) {
  const [note, setNote] = useState(false);
  const { ask } = useAssistant();
  const canLog = editable && ((a.hubspot_record_id && a.in_hubspot !== false) || (a.has_rollout && a.monday_item_id));
  const lines = [
    ['Deal', [a.deal_name, a.deal_stage, a.deal_amount != null && formatUSD(a.deal_amount), a.deal_close_date && `Close: ${formatDate(a.deal_close_date)}`].filter(Boolean).join(' · ') || 'No linked deal'],
    ['Last 2 activities', <BriefActivities accountId={a.id}/>],
    ['Rollout', a.has_rollout ? [a.stage, a.plan_health, a.target_go_live && `Go-live: ${formatDate(a.target_go_live)}`].filter(Boolean).join(' · ') || 'Started' : 'No rollout yet'],
    ['Money', a.erp_customer_number ? `${formatUSD(a.erp_open_balance ?? 0)} open · ${formatUSD(a.erp_overdue_amount ?? 0)} overdue · ${a.erp_credit_hold ? 'Credit hold' : 'No credit hold'}` : 'No ERP record'],
    ['Next step', nextStep(a)],
  ];
  return <article className="space-y-4 [overflow-wrap:anywhere]">
    {!embedded && <h1 className="page-title">{a.account_name}</h1>}
    <dl className="card-surface divide-y text-sm">{lines.map(([label, value]) => <div key={label} className="px-4 py-3"><dt className="mb-1 text-xs font-semibold text-muted-foreground">{label}</dt><dd>{value}</dd></div>)}</dl>
    <div className={embedded ? 'hidden' : 'grid gap-2'}>
      <Button disabled={!canLog} aria-expanded={note} onClick={() => setNote(!note)}><NotebookPen/>{note ? 'Close note' : 'Log note'}</Button>
      {note && canLog && <LogNoteBox account={a}/>}
      <Button className="bg-ai text-ai-foreground" onClick={() => ask(`Brief me on ${a.account_name}${a.domain ? ` (${a.domain})` : ''}`)}><Sparkles/>Ask AI about this</Button>
      <Button asChild variant="outline"><Link to="/accounts/$accountId" params={{ accountId:a.id }} search={{ full: true }}><ArrowUpRight/>Open full page</Link></Button>
    </div>
  </article>;
}