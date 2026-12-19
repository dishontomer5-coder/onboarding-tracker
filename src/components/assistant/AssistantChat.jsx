import { useEffect, useRef, useState } from "react";
import { Loader2, Send, Sparkles } from "lucide-react";
import DictateButton from '@/components/assistant/DictateButton';
import MessageBubble from "@/components/assistant/MessageBubble";

const SUGGESTIONS = ["Which of my accounts need attention?", "What tasks are overdue?", "How is Northwind Freight doing?"];

// Presentational chat; the conversation itself lives in useAssistantSession (owned by the app shell).
export default function AssistantChat({ session, logging = false }) {
  const { items, messages, send, sending, error, started } = session;
  const [text, setText] = useState("");
  const endRef = useRef(null);
  const inputRef = useRef(null);

  // Follow new messages and streamed growth of the latest answer (messages changes on every update).
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, items.length]);

  useEffect(() => {
    if (logging || window.matchMedia("(min-width: 768px)").matches) inputRef.current?.focus();
  }, [logging]);

  const submit = async (content) => {
    const value = content.trim();
    if (!value || sending) return;
    setText("");
    const ok = await send(value);
    if (!ok) setText(value);
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-surface-subtle p-4">
        {logging && !started && <p className="rounded-xl border bg-card p-4 text-sm">Type or dictate your update, then tap Send. I’ll show you the plan and ask “Go ahead?” before making changes.</p>}
        {!started && !logging && (
          <div className="flex flex-col items-center gap-4 py-8 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-ai-soft text-ai">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-medium text-foreground">Ask about your accounts, or tell me what to update.</p>
              <p className="mt-1 text-xs text-muted-foreground">I only see the accounts you can see. I ask before changing anything.</p>
            </div>
            <div className="flex w-full flex-col gap-2">
              {SUGGESTIONS.map((s) => (
                <button key={s} type="button" onClick={() => submit(s)} className="focus-ring rounded-md border border-border bg-card px-3 py-2 text-left text-sm text-foreground transition-colors hover:border-ai/40 hover:bg-ai-soft">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {items.map((m, i) => <MessageBubble key={m.id ?? i} message={m} />)}
        {sending && (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Loader2 className="h-3 w-3 animate-spin" /> Sending…
          </p>
        )}
        <div ref={endRef} />
      </div>
      {error && <p role="alert" className="border-t border-danger-border bg-danger-soft px-4 py-2 text-xs text-danger-foreground">{error}</p>}
      <form onSubmit={(e) => { e.preventDefault(); submit(text); }} className="flex items-center gap-2 border-t border-border bg-card p-3">
        <input
          ref={inputRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          autoFocus={logging}
          style={logging ? {minWidth:0} : undefined}
          placeholder={logging ? 'What happened?' : 'e.g. How is Northwind Freight doing?'}
          aria-label="Message the onboarding assistant"
          className="h-11 flex-1 rounded-md border border-input bg-card px-3 text-base outline-none transition-colors placeholder:text-muted-foreground focus:border-ai focus:ring-2 focus:ring-ai/20 md:text-sm"
        />
        {logging && <DictateButton setText={setText} inputRef={inputRef} disabled={sending}/>}
        <button type="submit" disabled={sending || !text.trim()} className="focus-ring flex h-11 w-11 items-center justify-center rounded-md bg-ai text-ai-foreground transition-colors hover:bg-ai/90 disabled:cursor-not-allowed disabled:opacity-50" aria-label="Send">
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}