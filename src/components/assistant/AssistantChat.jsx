import { useEffect, useRef, useState } from "react";
import { Send, Sparkles } from "lucide-react";
import { base44 } from "@/api/base44Client";
import MessageBubble from "@/components/assistant/MessageBubble";

const AGENT = "onboarding_assistant";

// The live subscription can deliver only the assistant's messages. When it has no user messages,
// put each question the user typed before the assistant turn (agent_loop_id) that answers it.
function withQuestions(messages, sent) {
  if (messages.some((m) => m.role === "user")) return messages;
  const out = [];
  let u = 0;
  let loop;
  for (const m of messages) {
    const key = m.agent_loop_id ?? "single";
    if (key !== loop) {
      if (u < sent.length) out.push({ role: "user", content: sent[u++] });
      loop = key;
    }
    out.push(m);
  }
  while (u < sent.length) out.push({ role: "user", content: sent[u++] });
  return out;
}

export default function AssistantChat() {
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const sentRef = useRef([]);
  const endRef = useRef(null);

  useEffect(() => {
    if (!conversation?.id) return undefined;
    // The SDK may return an unsubscribe function, an object with unsubscribe(), or a promise of either.
    // React requires the cleanup to be a function, so always return one.
    const sub = base44.agents.subscribeToConversation(conversation.id, (data) => setMessages(data?.messages ?? []));
    return () => {
      Promise.resolve(sub)
        .then((s) => (typeof s === "function" ? s() : s?.unsubscribe?.()))
        .catch(() => {});
    };
  }, [conversation?.id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const send = async (e) => {
    e.preventDefault();
    const content = text.trim();
    if (!content || sending) return;
    setText("");
    setSending(true);
    const convo = conversation ?? (await base44.agents.createConversation({ agent_name: AGENT, metadata: { name: content.slice(0, 60) } }));
    if (!conversation) setConversation(convo);
    sentRef.current.push(content);
    setMessages((m) => [...m]); // re-render so the question shows right away
    await base44.agents.addMessage(convo, { role: "user", content });
    setSending(false);
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-[#F8FAFC] p-4">
        {messages.length === 0 && sentRef.current.length === 0 && (
          <div className="py-10 text-center text-sm text-muted-foreground">
            <Sparkles className="mx-auto mb-2 h-6 w-6 text-[#2563EB]" />
            Ask about your accounts, or tell me what to update.
          </div>
        )}
        {withQuestions(messages, sentRef.current).map((m, i) => <MessageBubble key={m.id ?? i} message={m} />)}
        <div ref={endRef} />
      </div>
      <form onSubmit={send} className="flex items-center gap-2 border-t border-border bg-white p-3">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. How is Northwind Freight doing?" className="h-11 flex-1 rounded-md border border-border px-3 text-base outline-none focus:border-[#2563EB] md:text-sm" />
        <button type="submit" disabled={sending || !text.trim()} className="flex h-11 w-11 items-center justify-center rounded-md bg-[#2563EB] text-white disabled:opacity-50" aria-label="Send">
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}