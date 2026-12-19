import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { addMonths, addWeeks } from 'date-fns';
import { requireUser } from '@/lib/auth-middleware';
import { loadAsCaller, fail, logChange } from '@/lib/actionCore.server';
import { canDismiss } from '@/lib/permissions';
import { attentionFields, reasons, flagKey } from '@/lib/attentionFlags';

export const dismissAttention = createServerFn({ method: 'POST' })
  .middleware([requireUser])
  .validator(z.object({ id: z.string().min(1).max(64), flag: z.string().min(1).max(200), duration: z.enum(['week','month','forever']), reason: z.string().trim().max(500).optional() }))
  .handler(async ({ data, context }) => {
    const client = context.getBase44();
    const user = context.user;
    const account = await loadAsCaller(client, 'Account', data.id);
    if (!canDismiss(user, account)) fail(403, 'Not allowed to dismiss this flag');
    const active = reasons(account.attention_reason);
    if (!account.attention_flag || !active.includes(data.flag)) fail(409, 'Flag changed');
    const now = new Date();
    const until = data.duration === 'forever' ? 'forever' : (data.duration === 'week' ? addWeeks(now, 1) : addMonths(now, 1)).toISOString();
    const dismissal = { dismissed_until: until, reason: data.reason || '', dismissed_by: user.email };
    const db = client.asServiceRole.entities;
    const key = flagKey(data.flag);
    await db.Account.update(account.id, {
      attention_dismissals: { ...account.attention_dismissals, [key]: dismissal },
      ...attentionFields(active.filter(flag => flag !== data.flag)),
    });
    await logChange(db, user, { account, field: 'Attention dismissed', old_value: data.flag,
      new_value: `${until === 'forever' ? 'Forever' : `Until ${until}`}${data.reason ? `: ${data.reason}` : ''}` });
    return { ok: true };
  });