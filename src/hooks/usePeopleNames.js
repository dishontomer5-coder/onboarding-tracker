import { useIsMobile } from '@/hooks/use-mobile';
import { useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/lib/AuthContext";
import { personName } from "@/lib/people";
import { getPeopleNames } from "@/lib/people-fns";

// nameOf(email): "You", the person's app account name, or a readable name from the email. Never the email itself.
export default function usePeopleNames() {
  const { user } = useAuth();
  const load = useServerFn(getPeopleNames);
  const phone = useIsMobile();
  const q = useQuery({ enabled: !phone, queryKey: ["accounts", "people-names"], queryFn: () => load(), staleTime: 5 * 60 * 1000 });
  const names = phone ? undefined : q.data?.names;
  const nameOf = useCallback((email) => personName(email, user, names), [user, names]);
  return { nameOf, assignable: phone ? [] : q.data?.assignable ?? [] };
}