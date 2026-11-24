"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { api } from "@/lib/api/client";
import type { Ad, PageQuery, Paginated } from "@/lib/api/types";

export interface AdInput {
  source: string;
  placement: string;
  image_url: string;
  media_id?: string | null;
  link: string;
  sponsor: string;
  is_active: boolean;
  sort_order: number;
}

export const adKeys = {
  all: ["ads"] as const,
  list: (filters: PageQuery & { placement?: string }) => [...adKeys.all, "list", filters] as const,
};

export function useAds(filters: PageQuery & { placement?: string }) {
  return useQuery({
    queryKey: adKeys.list(filters),
    queryFn: () => api<Paginated<Ad>>("/ads", { query: { ...filters } }),
    placeholderData: keepPreviousData,
  });
}

export function useSaveAd() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: AdInput & { id?: string }) =>
      id ? api<Ad>(`/ads/${id}`, { method: "PUT", body }) : api<Ad>("/ads", { method: "POST", body }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adKeys.all });
      toast.success("Advertisement saved");
    },
  });
}

export function useDeleteAd() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<null>(`/ads/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adKeys.all });
      toast.success("Advertisement deleted");
    },
  });
}
