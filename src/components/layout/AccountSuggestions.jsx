import { useEffect } from 'react';
import { Building2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function AccountSuggestions({ rows, active, choose, loading, error }) {
  useEffect(() => {
    if (active >= 0) document.getElementById(`account-match-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);
  const status = loading ? 'Searching…' : error ? 'Couldn’t load accounts.' : !rows.length ? 'No matching accounts' : null;
  return (
    <div id="account-matches" role="listbox" aria-label="Matching accounts" className="absolute right-0 top-full mt-2 max-h-[min(22rem,70vh)] w-80 overflow-y-auto rounded-md border bg-popover p-1 text-sm shadow-pop">
      {status && <div role="option" aria-disabled="true" className="px-3 py-4 text-muted-foreground">{status}</div>}
      {rows.map((account, i) => (
        <div key={account.id} role="option" id={`account-match-${i}`} aria-selected={active === i}
          onMouseDown={e => e.preventDefault()} onClick={() => choose(account)}
          className={cn('flex cursor-pointer items-center gap-3 rounded px-3 py-2 hover:bg-muted', active === i && 'bg-primary-soft text-primary')}>
          <Building2 className="size-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0"><div className="truncate font-medium">{account.account_name}</div>
            {account.domain && <div className="truncate text-xs text-muted-foreground">{account.domain}</div>}
          </div>
        </div>
      ))}
    </div>
  );
}