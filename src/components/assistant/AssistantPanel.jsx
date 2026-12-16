import { MessageCircle, Sparkles } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useIsMobile } from "@/hooks/use-mobile";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import AssistantChat from "@/components/assistant/AssistantChat";
import { useAuth } from "@/lib/AuthContext";
import { getWhatsAppChatLink } from "@/lib/whatsapp-fns";

const TITLE = "Onboarding assistant";
const SUBTITLE = "Answers from the accounts you can see";

// First time: open Base44's connect link. The SDK adds the signed-in session, so WhatsApp gets a
// one-time activation code that ties the phone to this user. After that this browser remembers the
// link and opens the plain chat (no code pasted again). "Link again" forces a new code, e.g. to
// switch WhatsApp to a different login.
const linkedKey = (email) => `wa-linked:${email ?? "unknown"}`;

async function openWhatsApp(email, relink) {
  const connectUrl = base44.agents.getWhatsAppConnectURL("onboarding_assistant");
  if (relink || !localStorage.getItem(linkedKey(email))) {
    window.open(connectUrl, "_blank", "noopener");
    localStorage.setItem(linkedKey(email), "1");
    return;
  }
  const win = window.open("", "_blank"); // opened now, so the browser doesn't block it after the await
  try {
    const { url } = await getWhatsAppChatLink();
    win.location.href = url || connectUrl;
  } catch {
    win.location.href = connectUrl;
  }
}

function Heading({ Title, Description }) {
  const { user } = useAuth();
  const email = user?.email;
  const linked = typeof window !== "undefined" && !!localStorage.getItem(linkedKey(email));
  return (
    <div className="flex w-full items-center gap-2.5 text-left">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ai-soft text-ai">
        <Sparkles className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <Title className="text-[15px] font-semibold leading-tight">{TITLE}</Title>
        <Description className="text-xs text-muted-foreground">{SUBTITLE}</Description>
      </div>
      <button
        type="button"
        onClick={() => openWhatsApp(email, false)}
        title={linked ? "Open your WhatsApp chat with the assistant" : "Link WhatsApp to your login (one time)"}
        className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <MessageCircle className="h-3.5 w-3.5" />
        Link WhatsApp
      </button>
      {linked && (
        <button
          type="button"
          onClick={() => openWhatsApp(email, true)}
          className="shrink-0 text-[11px] text-muted-foreground underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
        >
          Link again
        </button>
      )}
    </div>
  );
}

// Desktop: a sheet from the right edge, under the top-bar trigger that opens it. Mobile: a bottom drawer.
export default function AssistantPanel({ open, onOpenChange, session }) {
  const isMobile = useIsMobile();
  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent className="h-[85vh]">
          <DrawerHeader className="border-b border-border">
            <Heading Title={DrawerTitle} Description={DrawerDescription} />
          </DrawerHeader>
          <AssistantChat session={session} />
        </DrawerContent>
      </Drawer>
    );
  }
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
        <SheetHeader className="border-b border-border px-4 py-3 pr-12">
          <Heading Title={SheetTitle} Description={SheetDescription} />
        </SheetHeader>
        <AssistantChat session={session} />
      </SheetContent>
    </Sheet>
  );
}
