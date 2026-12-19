import { Link } from "@tanstack/react-router";
import { House, Handshake, Sparkles, ListChecks } from 'lucide-react';

const links = [['/', 'Home', House], ['/deals', 'Deals', Handshake], ['/tasks', 'Tasks', ListChecks]];

export default function MobileNav({ onAsk }) {
  return <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-[1fr_1fr_1.15fr_2fr] bg-sidebar pb-[env(safe-area-inset-bottom)] text-xs font-medium text-sidebar-foreground md:hidden">
    {links.map(([to,label,Icon]) => <Link key={to} to={to} activeOptions={{exact:true}}
      className={`flex min-h-[68px] flex-col items-center justify-center gap-1 ${to === '/tasks' ? 'col-start-4 row-start-1 w-3/4 justify-self-center' : ''}`}
      activeProps={{className:'bg-sidebar-accent text-sidebar-accent-foreground'}}>
      <Icon size={21}/>{label}
    </Link>)}
    <button type="button" onClick={onAsk} aria-haspopup="dialog" className="col-start-3 row-start-1 flex flex-col items-center gap-1 text-sidebar-primary">
      <span className="-mt-3 grid h-12 w-12 place-items-center rounded-full bg-ai text-ai-foreground ring-4 ring-sidebar"><Sparkles size={26}/></span>Ask AI
    </button>
  </nav>;
}