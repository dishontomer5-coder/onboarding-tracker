import { Sparkles } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import AssistantChat from "@/components/assistant/AssistantChat";

const TITLE = "Onboarding assistant";
const SUBTITLE = "Answers from the accounts you can see";

function Heading({ Title, Description }) {
  return (
    <div className="flex items-center gap-2.5 text-left">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ai-soft text-ai">
        <Sparkles className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <Title className="text-[15px] font-semibold leading-tight">{TITLE}</Title>
        <Description className="text-xs text-muted-foreground">{SUBTITLE}</Description>
      </div>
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
