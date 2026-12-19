import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import AdminDisclosure from "@/components/admin/AdminDisclosure";
import { Button } from "@/components/ui/button";
import { getMondayConfig, saveMondayBoard } from "@/lib/monday-fns";

// "Board: <name>" line under the Monday.com sync card; opens to the board settings.
export default function MondaySettings() {
  const queryClient = useQueryClient();
  const loadConfig = useServerFn(getMondayConfig);
  const save = useServerFn(saveMondayBoard);
  const config = useQuery({ queryKey: ["monday-config"], queryFn: () => loadConfig() });
  const [boardId, setBoardId] = useState("");
  const [error, setError] = useState("");

  const mutation = useMutation({
    mutationFn: (board_id) => save({ data: { board_id } }),
    onSuccess: (res) => {
      if (res.error) return setError(res.error);
      setError("");
      setBoardId("");
      toast.success(`Connected “${res.board_name}” (${res.items} items)`);
      queryClient.invalidateQueries({ queryKey: ["monday-config"] });
      queryClient.invalidateQueries({ queryKey: ["monday-board"] });
    },
    onError: (e) => setError(e.message),
  });

  const current = config.data;
  const name = config.isPending ? "Loading…" : current ? current.board_name ?? `ID ${current.board_id}` : "None connected";
  return (
    <AdminDisclosure label={<><span className="text-muted-foreground">Board: </span><span className="font-medium">{name}</span></>}>
      <form
        onSubmit={(e) => { e.preventDefault(); if (/^\d+$/.test(boardId.trim())) mutation.mutate(boardId.trim()); else setError("Board ID must be digits only."); }}
        className="space-y-2 p-4"
      >
        {current && <p className="text-xs text-muted-foreground">Connected: {current.board_name ?? "Board"} (ID <span className="font-mono">{current.board_id}</span>)</p>}
        <label htmlFor="board-id" className="block text-sm font-medium">Board ID</label>
        <p className="text-xs text-muted-foreground">The number in the board's address, after /boards/.</p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input id="board-id" value={boardId} onChange={(e) => setBoardId(e.target.value)} inputMode="numeric" placeholder="e.g. 1234567890" className="h-9 min-w-0 flex-1 rounded-md border border-border px-3 font-mono text-base outline-none focus:border-primary md:text-sm" />
          <Button type="submit" disabled={mutation.isPending || !boardId.trim()}>{mutation.isPending ? "Checking…" : current ? "Change board" : "Connect board"}</Button>
        </div>
        {error && <p className="text-sm text-danger-foreground">{error}</p>}
      </form>
    </AdminDisclosure>
  );
}