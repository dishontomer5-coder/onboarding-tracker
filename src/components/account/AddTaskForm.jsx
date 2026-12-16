import { useState } from "react";
import { Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import useAccountAction from "@/hooks/useAccountAction";
import { addTask } from "@/lib/rollout-fns";

export default function AddTaskForm({ account }) {
  const add = useAccountAction(addTask, "Task added on Monday.com");
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");

  const submit = (e) => {
    e.preventDefault();
    add.mutate({ account_id: account.id, title: title.trim(), due_date: due }, {
      onSuccess: (res) => {
        if (!res?.error) { setTitle(""); setDue(""); }
      },
    });
  };

  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2 border-t border-border px-4 py-3">
      <Input placeholder="New task" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} disabled={add.isPending} className="h-8 min-w-0 basis-full text-sm sm:basis-0 sm:flex-1" aria-label="Task name" />
      <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} disabled={add.isPending} className="h-8 w-40 text-xs" aria-label="Due date" />
      <Button type="submit" size="sm" className="h-8" disabled={add.isPending || !title.trim() || !due}>
        {add.isPending ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Plus className="mr-1.5 h-3.5 w-3.5" />}
        {add.isPending ? "Adding…" : "Add task"}
      </Button>
    </form>
  );
}