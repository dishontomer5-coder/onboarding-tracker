import { Building2, Handshake, KanbanSquare, LayoutDashboard, ListChecks, ShieldCheck, Zap } from "lucide-react";

export const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { to: "/accounts", label: "Accounts", icon: Building2 },
  { to: "/deals", label: "Deals", icon: Handshake },
  { to: "/boards", label: "Boards", icon: KanbanSquare },
  { to: "/tasks", label: "Tasks", icon: ListChecks },
  { to: "/automations", label: "Automations", icon: Zap },
  { to: "/admin", label: "Admin", icon: ShieldCheck, adminOnly: true },
];

export function visibleNav(isAdmin) {
  return NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);
}