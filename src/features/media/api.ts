"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { api } from "@/lib/api/client";
import type { Media, MediaKind, MediaPurpose, PageQuery, Paginated } from "@/lib/api/types";

export interface MediaFilters extends PageQuery {
  purpose?: MediaPurpose;
  kind?: MediaKind;
  owner_id?: string;
}

export const mediaKeys = {
  all: ["media"] as const,
  list: (filters: MediaFilters) => [...mediaKeys.all, "list", filters] as const,
};

export function useMediaList(filters: MediaFilters) {
  return useQuery({
    queryKey: mediaKeys.list(filters),
    queryFn: ({ signal }) => api<Paginated<Media>>("/media", { query: { ...filters }, signal }),
    placeholderData: keepPreviousData,
  });
}

export function useDeleteMedia() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<null>(`/media/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: mediaKeys.all });
      void queryClient.invalidateQueries({ queryKey: ["users"] });
      toast.success("File deleted");
    },
  });
}
