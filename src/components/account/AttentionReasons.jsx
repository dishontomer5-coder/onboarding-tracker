import { useAuth } from '@/lib/AuthContext';
import { canDismiss } from '@/lib/permissions';
import { reasons } from '@/lib/attentionFlags';
import DismissFlag from '@/components/account/DismissFlag';

export default function AttentionReasons({ account, className = '' }) {
  const { user } = useAuth();
  if (!account.attention_flag) return null;
  return <div className={`space-y-1 text-sm ${className}`}>
    {reasons(account.attention_reason).map(flag => <div className="flex flex-wrap items-center gap-x-2" key={flag}>
      <span>{flag}</span>
      {canDismiss(user, account) && <DismissFlag account={account} flag={flag} />}
    </div>)}
  </div>;
}