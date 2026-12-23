import { Link } from "@tanstack/react-router";
import { Image } from "@/components/ui/image";
import { LOGO_URL } from "@/lib/brand";
import { visibleNav } from "@/lib/nav";

export default function SideRail({ isAdmin }) {
  return (
    <aside className="desktop-side-rail fixed inset-y-0 left-0 z-30 hidden w-16 flex-col items-center bg-sidebar py-3 md:flex">
      <Link to="/" aria-label="Ridgeline CRM home" className="mb-6 block h-10 w-10 overflow-hidden rounded-md focus-visible:outline-sidebar-ring">
        <Image src={LOGO_URL} alt="" className="h-10 w-10" />
      </Link>
      <nav aria-label="Main" className="flex flex-1 flex-col items-center gap-1.5">
        {visibleNav(isAdmin).map(({ to, label, icon: Icon, exact }) => (
          <Link
            key={to}
            to={to}
            title={label}
            activeOptions={{ exact: !!exact }}
            className="relative flex h-10 w-10 items-center justify-center rounded-md text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground focus-visible:outline-sidebar-ring"
            activeProps={{
              className: "!bg-sidebar-accent !text-sidebar-accent-foreground before:absolute before:-left-3 before:bottom-2 before:top-2 before:w-[3px] before:rounded-r-full before:bg-sidebar-ring",
              "aria-current": "page",
            }}
          >
            <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
            <span className="sr-only">{label}</span>
          </Link>
        ))}
      </nav>
    </aside>
  );
}