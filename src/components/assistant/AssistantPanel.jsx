import { MessageCircle, Sparkles } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useIsMobile } from "@/hooks/use-mobile";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import AssistantChat from "@/components/assistant/AssistantChat";

const TITLE = "Onboarding assistant";
const SUBTITLE = "Answers from the accounts you can see";

// Links WhatsApp to this user, once. The SDK adds the signed-in session to Base44's connect link, which
// opens WhatsApp with a one-time activation code. Base44 picks a number from a pool on every link, so
// there is no stable "plain chat" link to open instead: after linking, users chat from WhatsApp itself.
export function openWhatsApp() {
  window.open(base44.agents.getWhatsAppConnectURL("onboarding_assistant"), "_blank", "noopener");
}

function Heading({ Title, Description }) {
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
        onClick={openWhatsApp}
        title="One-time setup: links your WhatsApp to this login. After that, just open the chat in WhatsApp."
        className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <MessageCircle className="h-3.5 w-3.5" />
        Link WhatsApp
      </button>
    </div>
  );
}

// Desktop: a sheet from the right edge, under the top-bar trigger that opens it. Mobile: a bottom drawer.
export default function AssistantPanel({ open, onOpenChange, session, logging }) {
  const isMobile = useIsMobile();
  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange} autoFocus={!!logging}>
        <DrawerContent className="h-[85vh]">
          <DrawerHeader className="border-b border-border">
            <Heading Title={DrawerTitle} Description={DrawerDescription} />
          </DrawerHeader>
          <AssistantChat session={session} logging={logging} />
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