import { useEffect, useState } from 'react';
import { useIsMobile } from '@/hooks/use-mobile';
import { ChevronDown } from 'lucide-react';

export default function usePhonePreview(items, scope = 'list') {
  const phone = useIsMobile();
  const [expanded, setExpanded] = useState(null);
  useEffect(() => { setExpanded(null); }, [scope, phone]);
  const limited = phone && expanded !== scope && items.length > 5;
  const more = limited ? <button type="button" className="flex min-h-11 w-full items-center justify-center gap-2 border-t text-sm font-medium text-primary" onClick={() => setExpanded(scope)}>See all <ChevronDown size={16}/></button> : null;
  return { phone, visible: limited ? items.slice(0,5) : items, more };
}