import { useQuery } from "@tanstack/react-query";
import { getMyProfile } from "@/features/settings/services/profile";

export function useProfile() {
  return useQuery({ queryKey: ["profile"], queryFn: getMyProfile });
}

/** Stored amounts are always in the base currency (USD); see use-fx for display conversion. */
export function useCurrency() {
  return "USD";
}
