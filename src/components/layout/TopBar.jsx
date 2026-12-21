import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Search, Sparkles } from "lucide-react";
import { teamContext } from "@/lib/constants";
import { LOGO_URL } from "@/lib/brand";
import { Image } from "@/components/ui/image";
import { cn } from "@/lib/utils";
import NotificationBell from "@/components/layout/NotificationBell";
import UserMenu from "@/components/layout/UserMenu";
import AccountSuggestions from '@/components/layout/AccountSuggestions';
import useAccountSuggestions from '@/hooks/useAccountSuggestions';

export default function TopBar({ user, assistantOpen, onOpenAssistant }) {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const [q, setQ] = useState("");

  useEffect(() => {
    const onKey = (e) => {
      const tag = document.activeElement?.tagName;
      if (e.key === "/" && tag !== "INPUT" && tag !== "TEXTAREA") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(-1);
  const open = focused && !!q.trim();
  const matches = useAccountSuggestions(user?.id, open ? q.trim() : '');
  const choose = (account) => {
    inputRef.current.blur();
    setQ('');
    navigate({ to: '/accounts/$accountId', params: { accountId: account.id } });
  };
  const onKeyDown = (e) => {
    if (e.key === 'Escape') return inputRef.current.blur();
    const n = matches.rows.length;
    if (!n || !['ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    setActive(e.key === 'ArrowDown' ? (active + 1) % n : active <= 0 ? n - 1 : active - 1);
  };
  const submit = (e) => {
    e.preventDefault();
    if (matches.rows[active]) return choose(matches.rows[active]);
    inputRef.current.blur();
    navigate({ to: "/accounts", search: q.trim() ? { q: q.trim() } : {} });
  };

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-border bg-card/95 px-4 backdrop-blur md:gap-3 md:px-8">
      <Image src={LOGO_URL} alt="" className="h-7 w-7 shrink-0 overflow-hidden rounded md:hidden" />
      <span className="truncate text-[15px] font-semibold tracking-tight text-foreground">Ridgeline CRM</span>
      {user && (
        <span className="hidden shrink-0 rounded-full border border-border bg-surface-subtle px-2.5 py-0.5 text-xs font-medium text-muted-foreground sm:inline lg:hidden">
          {teamContext(user)}
        </span>
      )}
      <form onSubmit={submit} className="relative ml-auto hidden w-64 items-center gap-2 rounded-md border border-input bg-surface-subtle px-3 transition-colors focus-within:border-primary focus-within:bg-card focus-within:ring-2 focus-within:ring-primary/15 md:flex xl:w-72">
        <Search className="h-4 w-4 text-muted-foreground" />
        <input
          ref={inputRef}
          value={q}
          role="combobox" autoComplete="off" aria-autocomplete="list" aria-expanded={open}
          aria-controls={open ? 'account-matches' : undefined}
          aria-activedescendant={matches.rows[active] ? `account-match-${active}` : undefined}
          onFocus={() => setFocused(true)} onBlur={() => { setFocused(false); setActive(-1); }}
          onKeyDown={onKeyDown}
          onChange={(e) => { setQ(e.target.value); setActive(-1); }}
          placeholder="Search accounts"
          aria-label="Search accounts"
          className="h-9 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
        <kbd className="rounded border border-border bg-card px-1.5 font-mono text-xs text-muted-foreground">/</kbd>
        {open && <AccountSuggestions {...matches} active={active} choose={choose} />}
      </form>
      {/* The assistant opens as a panel from the right edge, directly under this button. */}
      <button
        type="button"
        onClick={onOpenAssistant}
        aria-haspopup="dialog"
        aria-expanded={!!assistantOpen}
        className={cn(
          "focus-ring ml-auto hidden md:flex h-11 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors md:ml-0 md:h-9",
          assistantOpen ? "border-ai bg-ai text-ai-foreground" : "border-ai/30 bg-ai-soft text-ai hover:border-ai/60 hover:bg-ai/10",
        )}
      >
        <Sparkles className="h-4 w-4" />
        <span className="hidden sm:inline">Raider</span>
        <span className="sr-only sm:hidden">Open Raider</span>
      </button>
      <span className="ml-auto md:hidden" />
      <NotificationBell user={user} />
      <UserMenu user={user} />
    </header>
  );
}