import { useCallback, useMemo, useState } from "react";
import { AssistantContext } from "@/lib/AssistantContext";
import { Outlet, Navigate, useRouterState } from "@tanstack/react-router";
import { useIsMobile } from '@/hooks/use-mobile';
import MobileHome from '@/components/mobile/MobileHome';
import { useAuth } from "@/lib/AuthContext";
import SideRail from "@/components/layout/SideRail";
import TopBar from "@/components/layout/TopBar";
import MobileNav from "@/components/layout/MobileNav";
import AssistantPanel from "@/components/assistant/AssistantPanel";
import useAssistantSession from "@/hooks/useAssistantSession";

export default function AppShell() {
  const { user } = useAuth();
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [logging, setLogging] = useState(false);
  // Lives here, not in the panel, so the conversation survives closing and reopening the panel.
  const assistant = useAssistantSession();
  const isAdmin = user?.role === "admin";
  const phone = useIsMobile();
  const path = useRouterState({select: s => s.location.pathname.replace(/\/+$/, '') || '/'});
  const { send, sending } = assistant;
  const ask = useCallback((text) => { setAssistantOpen(true); send(text); }, [send]);
  const assistantApi = useMemo(() => ({ ask, sending }), [ask, sending]);

  return (
    <AssistantContext.Provider value={assistantApi}>
    <div className="min-h-screen bg-background">
      {!phone && <SideRail isAdmin={isAdmin} />}
      <div className="md:pl-16">
        <TopBar user={user} assistantOpen={assistantOpen} onOpenAssistant={() => setAssistantOpen(true)} />
        <main className="mx-auto w-full max-w-[1440px] px-4 pb-28 pt-6 md:px-8 md:pb-12">
          {phone && path === '/admin' ? <Navigate to="/" replace /> : phone && path === '/' ? <MobileHome onAsk={() => setAssistantOpen(true)} onLog={() => { setLogging(true); setAssistantOpen(true); }} /> : <Outlet />}
        </main>
      </div>
      {phone && <MobileNav onAsk={() => setAssistantOpen(true)} />}
      <AssistantPanel open={assistantOpen} logging={logging} onOpenChange={open => { setAssistantOpen(open); if (!open) setLogging(false); }} session={assistant} />
    </div>
    </AssistantContext.Provider>
  );
}