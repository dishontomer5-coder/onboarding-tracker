import ReactMarkdown from "react-markdown";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const RUNNING = ["pending", "running", "in_progress"];

export default function MessageBubble({ message }) {
  const isUser = message.role === "user";
  const busy = message.tool_calls?.some((t) => RUNNING.includes(t.status));
  return (
    <div className={cn("flex", isUser ? "justify-end" : "justify-start")}>
      <div className={cn("max-w-[85%] rounded-lg px-3 py-2 text-sm", isUser ? "bg-[#2563EB] text-white" : "border border-border bg-white")}>
        {busy && (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Loader2 className="h-3 w-3 animate-spin" /> Looking up records…
          </p>
        )}
        {message.content && (isUser ? <p className="whitespace-pre-wrap">{message.content}</p> : (
          <div className="prose prose-sm max-w-none prose-p:my-1 prose-ul:my-1">
            <ReactMarkdown>{message.content}</ReactMarkdown>
          </div>
        ))}
      </div>
    </div>
  );
}