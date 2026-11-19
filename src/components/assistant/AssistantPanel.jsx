import { useIsMobile } from "@/hooks/use-mobile";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import AssistantChat from "@/components/assistant/AssistantChat";

const TITLE = "Onboarding assistant";

export default function AssistantPanel({ open, onOpenChange }) {
  const isMobile = useIsMobile();
  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent className="h-[85vh]">
          <DrawerHeader className="border-b border-border text-left">
            <DrawerTitle>{TITLE}</DrawerTitle>
          </DrawerHeader>
          <AssistantChat />
        </DrawerContent>
      </Drawer>
    );
  }
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
        <SheetHeader className="border-b border-border px-4 py-3">
          <SheetTitle>{TITLE}</SheetTitle>
        </SheetHeader>
        <AssistantChat />
      </SheetContent>
    </Sheet>
  );
}