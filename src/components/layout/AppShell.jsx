import { useState } from "react";
import { Outlet } from "@tanstack/react-router";
import { useAuth } from "@/lib/AuthContext";
import SideRail from "@/components/layout/SideRail";
import TopBar from "@/components/layout/TopBar";
import MobileNav from "@/components/layout/MobileNav";
import AssistantPanel from "@/components/assistant/AssistantPanel";

export default function AppShell() {
  const { user } = useAuth();
  const [assistantOpen, setAssistantOpen] = useState(false);
  const isAdmin = user?.role === "admin";
  const openAssistant = () => setAssistantOpen(true);

  return (
    <div className="min-h-screen bg-background">
      <SideRail isAdmin={isAdmin} onOpenAssistant={openAssistant} />
      <div className="md:pl-16">
        <TopBar user={user} onOpenAssistant={openAssistant} />
        <main className="mx-auto w-full max-w-[1440px] px-4 pb-28 pt-6 md:px-8 md:pb-12">
          <Outlet />
        </main>
      </div>
      <MobileNav isAdmin={isAdmin} />
      <AssistantPanel open={assistantOpen} onOpenChange={setAssistantOpen} />
    </div>
  );
}