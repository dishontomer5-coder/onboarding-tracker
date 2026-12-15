import ReactMarkdown from "react-markdown";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const RUNNING = ["pending", "running", "in_progress"];

// Message content can be a string or a list of parts; show only the text.
function textOf(content) {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) return content.map((p) => (typeof p === "string" ? p : p?.text ?? "")).join("");
  return content?.text ?? "";
}

export default function MessageBubble({ message }) {
  const isUser = message.role === "user";
  const busy = message.tool_calls?.some((t) => RUNNING.includes(t.status));
  const text = textOf(message.content).trim();
  if (!text && !busy) return null;
  return (
    <div className={cn("flex", isUser ? "justify-end" : "justify-start")}>
      <div className={cn("max-w-[85%] rounded-lg px-3 py-2 text-sm", isUser ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm border border-border bg-card text-foreground shadow-card")}>
        {busy && (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Loader2 className="h-3 w-3 animate-spin text-ai" /> Looking up records…
          </p>
        )}
        {text && (isUser ? <p className="whitespace-pre-wrap">{text}</p> : (
          <div className="prose prose-sm max-w-none prose-p:my-1 prose-ul:my-1">
            <ReactMarkdown>{text}</ReactMarkdown>
          </div>
        ))}
      </div>
    </div>
  );
}