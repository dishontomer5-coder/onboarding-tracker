import { useCallback, useEffect, useRef, useState } from "react";
import { base44 } from "@/api/base44Client";

const AGENT = "onboarding_assistant";

// The live subscription does not reliably include the user's own messages, so show the questions
// typed in this session, each before the assistant turn (agent_loop_id) that answers it.
function withQuestions(messages, sent) {
  const out = [];
  let u = 0;
  let loop;
  for (const m of messages.filter((x) => x.role !== "user")) {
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

// One assistant conversation per page session. Owned by the app shell (not the panel), so closing
// and reopening the panel keeps the conversation.
export default function useAssistantSession() {
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const sentRef = useRef([]);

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

  const send = useCallback(async (content) => {
    if (!content || sending) return false;
    setSending(true);
    setError(null);
    sentRef.current.push(content);
    setMessages((m) => [...m]); // re-render so the question shows right away
    try {
      const convo = conversation ?? (await base44.agents.createConversation({ agent_name: AGENT, metadata: { name: content.slice(0, 60) } }));
      if (!conversation) setConversation(convo);
      await base44.agents.addMessage(convo, { role: "user", content });
      return true;
    } catch {
      // Drop the failed question so a retry doesn't show it twice and shift every later answer.
      const i = sentRef.current.lastIndexOf(content);
      if (i >= 0) sentRef.current.splice(i, 1);
      setMessages((m) => [...m]);
      setError("The message didn't go through. Try again.");
      return false;
    } finally {
      setSending(false);
    }
  }, [conversation, sending]);

  return { items: withQuestions(messages, sentRef.current), messages, send, sending, error, started: sentRef.current.length > 0 };
}
