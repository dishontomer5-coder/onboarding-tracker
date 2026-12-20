import AdminHome from '@/components/mobile/AdminHome';
import ExecutiveHome from '@/components/mobile/ExecutiveHome';
import LeadHome from '@/components/mobile/LeadHome';
import RepHome from '@/components/mobile/RepHome';
import { useAuth } from '@/lib/AuthContext';

export default function MobileHome({onAsk,onLog}) {
  const { user } = useAuth();
  if (user?.role === 'lead') return <LeadHome key={`${user.id}:${user.territory}`} user={user} onAsk={onAsk}/>;
  if (user?.role === 'admin') return <AdminHome key={user.id} user={user} onAsk={onAsk} onLog={onLog}/>;
  if (user?.role === 'executive') return <ExecutiveHome user={user} onAsk={onAsk}/>;
  return user?.role === 'user' ? <RepHome key={user.id} user={user} onLog={onLog}/> : null;
}