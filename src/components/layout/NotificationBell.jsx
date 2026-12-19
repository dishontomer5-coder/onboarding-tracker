import usePhonePreview from '@/hooks/usePhonePreview';
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatDateTime } from "@/lib/constants";
import { cn } from "@/lib/utils";

// The signed-in user's own notifications (admins can read everyone's, so filter by recipient explicitly).
export default function NotificationBell({ user }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const email = user?.email?.toLowerCase();
  const list = useQuery({
    queryKey: ["notifications", email],
    queryFn: () => base44.entities.Notification.filter({ recipient_email: email }, { sort: "-created_at", limit: 20 }),
    enabled: !!email,
    refetchInterval: 60000,
  });
  const unread = useQuery({
    queryKey: ["notifications", email, "unread"],
    queryFn: () => base44.entities.Notification.count({ recipient_email: email, read: false }),
    enabled: !!email,
    refetchInterval: 60000,
  });
  const items = list.data?.items ?? [];
  const { visible, more } = usePhonePreview(items, `${email}:${open}`);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["notifications"] });

  const openItem = async (n) => {
    if (!n.read) await base44.entities.Notification.update(n.id, { read: true });
    refresh();
    setOpen(false);
    if (n.link) navigate({ to: n.link });
  };
  const markAll = async () => {
    for (const n of items.filter((i) => !i.read)) await base44.entities.Notification.update(n.id, { read: true });
    refresh();
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className="relative flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground data-[state=open]:bg-muted md:h-9 md:w-9" aria-label={unread.data > 0 ? `Notifications, ${unread.data} unread` : "Notifications"}>
          <Bell className="h-4 w-4" />
          {unread.data > 0 && (
            <span className="absolute right-0.5 top-0.5 min-w-[18px] rounded-full bg-danger px-1 text-center text-[11px] font-semibold leading-[18px] text-white">{unread.data > 99 ? "99+" : unread.data}</span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(380px,calc(100vw-2rem))] p-0">
        <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
          <span className="text-sm font-semibold">Notifications</span>
          {unread.data > 0 && <button type="button" onClick={markAll} className="text-xs font-medium text-primary hover:underline">Mark all read</button>}
        </div>
        {items.length === 0 ? <p className="px-4 py-8 text-center text-sm text-muted-foreground">No notifications yet.</p> : (
          <ul className="max-h-[min(420px,60dvh)] divide-y divide-border overflow-y-auto">
            {visible.map((n) => (
              <li key={n.id}>
                <button type="button" onClick={() => openItem(n)} className={cn("w-full space-y-0.5 px-4 py-3 text-left hover:bg-surface-subtle", !n.read && "bg-primary-soft")}>
                  <p className="text-sm font-medium">{n.title}</p>
                  {n.body && <p className="line-clamp-3 whitespace-pre-line text-xs text-muted-foreground">{n.body}</p>}
                  <p className="text-[11px] text-muted-foreground">{formatDateTime(n.created_at)}</p>
                </button>
              </li>
            ))}
          </ul>
        )}
        {more}
      </PopoverContent>
    </Popover>
  );
}