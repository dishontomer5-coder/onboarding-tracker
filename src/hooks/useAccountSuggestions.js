import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';

export default function useAccountSuggestions(userId, term) {
  const [debounced, setDebounced] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(term), 180);
    return () => clearTimeout(timer);
  }, [term]);
  const ready = !!term && term === debounced;
  const query = useQuery({
    queryKey: ['account-suggestions', userId, debounced], enabled: ready,
    queryFn: () => base44.entities.Account.filter({
      account_name: { $regex: debounced.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' },
    }, { sort: 'account_name', limit: 6 }),
  });
  return { rows: ready ? query.data?.items ?? [] : [], loading: !ready || query.isPending, error: query.isError };
}