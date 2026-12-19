export const NO_CSM = 'Customer with no CSM assigned';
export const overdueLabel = n => `On track but ${n} ${n === 1 ? 'task' : 'tasks'} overdue`;

// Stable identities even when the countdown, balance or overdue count changes.
export function flagKey(text) {
  if (text === NO_CSM) return 'no_csm';
  if (text.startsWith('On track but ')) return 'on_track_overdue';
  if (text === 'On credit hold') return 'credit_hold';
  if (text.startsWith('$')) return 'erp_overdue';
  if (text.startsWith('Signed,')) return 'no_rollout';
  if (text.includes('past go-live')) return 'past_live';
  return 'closing_unhealthy';
}
export const forLead = text => ['no_csm', 'on_track_overdue'].includes(flagKey(text));
export const reasons = text => (text || '').split(/; |, (?=\$)/).filter(Boolean);
export const attentionFields = flags => ({ attention_flag: flags.length > 0, attention_reason: flags.join('; ') });
export function visibleFlags(account, flags, now) {
  return flags.filter(text => {
    const until = account.attention_dismissals?.[flagKey(text)]?.dismissed_until;
    return until !== 'forever' && !(Date.parse(until) > now);
  });
}