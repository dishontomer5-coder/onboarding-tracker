import { useCallback, useMemo, useState } from "react";
import { AssistantContext } from "@/lib/AssistantContext";
import { Outlet } from "@tanstack/react-router";
import { useAuth } from "@/lib/AuthContext";
import SideRail from "@/components/layout/SideRail";
import TopBar from "@/components/layout/TopBar";
import MobileNav from "@/components/layout/MobileNav";
import AssistantPanel from "@/components/assistant/AssistantPanel";
import useAssistantSession from "@/hooks/useAssistantSession";

export default function AppShell() {
  const { user } = useAuth();
  const [assistantOpen, setAssistantOpen] = useState(false);
  // Lives here, not in the panel, so the conversation survives closing and reopening the panel.
  const assistant = useAssistantSession();
  const isAdmin = user?.role === "admin";
  const { send, sending } = assistant;
  const ask = useCallback((text) => { setAssistantOpen(true); send(text); }, [send]);
  const assistantApi = useMemo(() => ({ ask, sending }), [ask, sending]);

  return (
    <AssistantContext.Provider value={assistantApi}>
    <div className="min-h-screen bg-background">
      <SideRail isAdmin={isAdmin} />
      <div className="md:pl-16">
        <TopBar user={user} assistantOpen={assistantOpen} onOpenAssistant={() => setAssistantOpen(true)} />
        <main className="mx-auto w-full max-w-[1440px] px-4 pb-28 pt-6 md:px-8 md:pb-12">
          <Outlet />
        </main>
      </div>
      <MobileNav isAdmin={isAdmin} />
      <AssistantPanel open={assistantOpen} onOpenChange={setAssistantOpen} session={assistant} />
    </div>
    </AssistantContext.Provider>
  );
}