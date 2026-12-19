import { Link } from "@tanstack/react-router";
import { visibleNav } from "@/lib/nav";

export default function MobileNav({ isAdmin }) {
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-border bg-card pb-[env(safe-area-inset-bottom)] md:hidden">
      {visibleNav(isAdmin).map(({ to, label, icon: Icon, exact }) => (
        <Link
          key={to}
          to={to}
          activeOptions={{ exact: !!exact }}
          className="relative flex min-h-[56px] flex-1 flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground"
          activeProps={{ className: "!text-primary before:absolute before:inset-x-4 before:top-0 before:h-0.5 before:rounded-b-full before:bg-primary", "aria-current": "page" }}
        >
          <Icon className="h-5 w-5" />
          <span className="max-w-full truncate px-0.5">{label}</span>
        </Link>
      ))}
    </nav>
  );
}