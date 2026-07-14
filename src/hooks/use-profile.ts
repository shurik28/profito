import { useQuery } from "@tanstack/react-query";
import { getMyProfile } from "@/features/settings/services/profile";

export function useProfile() {
  return useQuery({ queryKey: ["profile"], queryFn: getMyProfile });
}

export function useCurrency() {
  const { data } = useProfile();
  return data?.currency ?? "USD";
}
