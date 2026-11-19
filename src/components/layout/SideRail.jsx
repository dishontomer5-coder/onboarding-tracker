import { Link } from "@tanstack/react-router";
import { Sparkles } from "lucide-react";
import { visibleNav } from "@/lib/nav";

export default function SideRail({ isAdmin, onOpenAssistant }) {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-16 flex-col items-center border-r border-border bg-white py-4 md:flex">
      <Link
        to="/"
        aria-label="Onboarding Tracker"
        className="mb-6 flex h-10 w-10 items-center justify-center rounded-md bg-[#0F172A] text-sm font-bold tracking-tight text-white"
      >
        OT
      </Link>
      <nav className="flex flex-1 flex-col items-center gap-2">
        {visibleNav(isAdmin).map(({ to, label, icon: Icon, exact }) => (
          <Link
            key={to}
            to={to}
            title={label}
            activeOptions={{ exact: !!exact }}
            className="flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-[#F1F5F9] hover:text-foreground"
            activeProps={{ className: "!bg-[#EFF6FF] !text-[#2563EB]" }}
          >
            <Icon className="h-5 w-5" />
            <span className="sr-only">{label}</span>
          </Link>
        ))}
      </nav>
      <button
        type="button"
        onClick={onOpenAssistant}
        title="Onboarding assistant"
        className="relative flex h-11 w-11 items-center justify-center rounded-full bg-[#2563EB] text-white shadow-md transition-transform hover:scale-105"
      >
        <Sparkles className="h-5 w-5" />
        <span className="absolute right-0.5 top-0.5 h-2.5 w-2.5 animate-pulse rounded-full border-2 border-white bg-[#16A34A]" />
        <span className="sr-only">Open onboarding assistant</span>
      </button>
    </aside>
  );
}