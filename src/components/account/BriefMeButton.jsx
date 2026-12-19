import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAssistant } from "@/lib/AssistantContext";

export default function BriefMeButton({ accountName }) {
  const { ask, sending } = useAssistant();
  return (
    <Button
      type="button"
      size="sm"
      aria-haspopup="dialog"
      disabled={sending}
      onClick={() => ask(`Brief me on ${accountName}`)}
      className="h-11 shrink-0 rounded-full border border-ai/30 bg-ai-soft px-3 text-ai hover:border-ai/60 hover:bg-ai/10 md:h-8"
    >
      <Sparkles aria-hidden="true" className="size-3.5" />
      Brief me
    </Button>
  );
}