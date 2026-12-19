import ExecutiveHome from '@/components/mobile/ExecutiveHome';
import LeadHome from '@/components/mobile/LeadHome';
import { Link } from '@tanstack/react-router';
import { ChevronRight, Building2 } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';

const homes = { admin: 'Executive', executive: 'Executive', lead: 'Team lead', user: 'Rep' };

export default function MobileHome({onAsk}) {
  const { user } = useAuth();
  if (user?.role === 'lead') return <LeadHome key={`${user.id}:${user.territory}`} user={user} onAsk={onAsk}/>;
  if (user?.role === 'admin' || user?.role === 'executive') return <ExecutiveHome user={user} onAsk={onAsk}/>;
  return <section className="space-y-5">
    <h1 className="page-title">Home</h1>
    <div className="card-surface">
      <div className="p-5">
        <h2 className="text-lg font-semibold">{homes[user?.role] ?? 'Rep'} overview</h2>
        <p className="mt-1 text-sm text-muted-foreground">Your mobile overview is coming soon.</p>
      </div>
      <Link to="/accounts" className="flex items-center gap-3 border-t px-5 py-4 text-sm font-medium text-primary">
        <Building2 size={19}/>Accounts<ChevronRight className="ml-auto" size={18}/>
      </Link>
    </div>
  </section>;
}