import { useQuery } from "@tanstack/react-query";
import { getMyRoles } from "../services/transactions";

export function useIsAdmin() {
  const { data } = useQuery({ queryKey: ["my-roles"], queryFn: getMyRoles, staleTime: 5 * 60_000 });
  return !!data?.includes("admin");
}
