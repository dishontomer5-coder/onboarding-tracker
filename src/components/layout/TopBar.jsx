import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { LogOut, Search, Sparkles } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { teamContext } from "@/lib/constants";
import NotificationBell from "@/components/layout/NotificationBell";

export default function TopBar({ user, onOpenAssistant }) {
  const navigate = useNavigate();
  const { logout } = useAuth();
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

  const submit = (e) => {
    e.preventDefault();
    navigate({ to: "/accounts", search: q.trim() ? { q: q.trim() } : {} });
  };

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-border bg-white/95 px-4 backdrop-blur md:px-8">
      <span className="truncate text-[15px] font-semibold tracking-tight">Onboarding Tracker</span>
      {user && (
        <span className="hidden shrink-0 rounded-full border border-border bg-[#F8FAFC] px-2.5 py-0.5 text-xs font-medium text-muted-foreground sm:inline">
          {teamContext(user)}
        </span>
      )}
      <form onSubmit={submit} className="ml-auto hidden w-72 items-center gap-2 rounded-md border border-border bg-[#F8FAFC] px-3 md:flex">
        <Search className="h-4 w-4 text-muted-foreground" />
        <input
          ref={inputRef}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search accounts"
          className="h-9 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
        <kbd className="rounded border border-border bg-white px-1.5 font-mono text-xs text-muted-foreground">/</kbd>
      </form>
      <button type="button" onClick={onOpenAssistant} className="ml-auto flex h-11 w-11 items-center justify-center rounded-md text-[#2563EB] md:hidden" aria-label="Open onboarding assistant">
        <Sparkles className="h-5 w-5" />
      </button>
      <NotificationBell user={user} />
      <button type="button" onClick={logout} title="Sign out" className="flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground hover:bg-[#F1F5F9] hover:text-foreground md:h-9 md:w-9">
        <LogOut className="h-4 w-4" />
        <span className="sr-only">Sign out</span>
      </button>
    </header>
  );
}