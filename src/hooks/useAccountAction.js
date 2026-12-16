import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";

const KEYS = ["account", "tasks", "accounts", "dashboard", "timeline", "contacts", "all-tasks"];

// Runs a write-back server function with a saving state, a toast, and a data refresh on success.
export default function useAccountAction(fn, successMessage) {
  const call = useServerFn(fn);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data) => call({ data }),
    onSuccess: (res) => {
      if (res?.error) return toast.error(res.error);
      if (res?.warning) toast.warning(res.warning);
      else toast.success(successMessage, res?.automation ? { description: `${res.automation}: Monday.com item and template tasks created, account team notified.` } : undefined);
      KEYS.forEach((k) => queryClient.invalidateQueries({ queryKey: [k] }));
    },
    onError: () => toast.error("Couldn't save. Nothing was changed."),
  });
}