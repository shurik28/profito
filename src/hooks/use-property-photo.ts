import { useQuery } from "@tanstack/react-query";
import { resolvePhotoUrl } from "@/features/properties/services/properties";

export function usePropertyPhoto(value: string | null | undefined) {
  return useQuery({
    queryKey: ["property-photo", value ?? null],
    queryFn: () => resolvePhotoUrl(value),
    enabled: !!value,
    staleTime: 50 * 60 * 1000, // refresh before the 1h signed URL expires
  });
}
