import { ChevronDown, LogOut } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { displayName, initials, roleLabel, teamContext } from "@/lib/people";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

// Who is signed in, always visible in the top bar. Sign out lives here, next to the name it signs out.
export default function UserMenu({ user }) {
  const { logout, isLoadingAuth } = useAuth();

  if (!user) {
    return (
      <div className="flex items-center gap-2" aria-label="Loading your profile">
        <span className="h-8 w-8 animate-pulse rounded-full bg-muted" />
        {isLoadingAuth && <span className="hidden h-3 w-24 animate-pulse rounded bg-muted lg:block" />}
      </div>
    );
  }

  const name = displayName(user);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="focus-ring flex min-h-[44px] items-center gap-2 rounded-md px-1.5 text-left transition-colors hover:bg-muted data-[state=open]:bg-muted md:min-h-9">
        <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
          {initials(user)}
        </span>
        <span className="hidden min-w-0 lg:block">
          <span className="block max-w-[180px] truncate text-sm font-medium leading-tight text-foreground">{name}</span>
          <span className="block text-xs leading-tight text-muted-foreground">{teamContext(user)}</span>
        </span>
        <ChevronDown aria-hidden className="hidden h-4 w-4 text-muted-foreground lg:block" />
        <span className="sr-only">Signed in as {name}. Open account menu</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="font-normal">
          <p className="truncate text-sm font-medium text-foreground">{name}</p>
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
          <p className="mt-1.5 inline-flex rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-medium text-primary">
            {roleLabel(user)} · {teamContext(user)}
          </p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => logout()} className="cursor-pointer gap-2">
          <LogOut className="h-4 w-4" /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
