import { Link } from "@tanstack/react-router";
import { visibleNav } from "@/lib/nav";

export default function SideRail({ isAdmin }) {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-16 flex-col items-center border-r border-border bg-card py-4 md:flex">
      <Link
        to="/"
        aria-label="Onboarding Tracker home"
        className="mb-6 flex h-10 w-10 items-center justify-center rounded-md bg-foreground text-sm font-bold tracking-tight text-background"
      >
        OT
      </Link>
      <nav aria-label="Main" className="flex flex-1 flex-col items-center gap-2">
        {visibleNav(isAdmin).map(({ to, label, icon: Icon, exact }) => (
          <Link
            key={to}
            to={to}
            title={label}
            activeOptions={{ exact: !!exact }}
            className="relative flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            activeProps={{ className: "!bg-primary-soft !text-primary", "aria-current": "page" }}
          >
            <Icon className="h-5 w-5" />
            <span className="sr-only">{label}</span>
          </Link>
        ))}
      </nav>
    </aside>
  );
}
