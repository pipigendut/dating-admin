"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { api } from "@/lib/api/client";
import type { Announcement, AnnouncementAudience, AnnouncementFrequency, PageQuery, Paginated } from "@/lib/api/types";

export interface AnnouncementInput {
  title: string;
  body: string;
  /** An upload with purpose announcement_image, or null for no image. */
  media_id: string | null;
  /** Both empty for no button. */
  cta_label: string;
  cta_target: string;
  starts_at: string | null;
  ends_at: string | null;
  frequency: AnnouncementFrequency;
  audience: AnnouncementAudience;
  priority: number;
  is_active: boolean;
}

export const announcementKeys = {
  all: ["announcements"] as const,
  list: (page: PageQuery) => [...announcementKeys.all, "list", page] as const,
};

export function useAnnouncements(page: PageQuery) {
  return useQuery({
    queryKey: announcementKeys.list(page),
    queryFn: ({ signal }) => api<Paginated<Announcement>>("/announcements", { query: { ...page }, signal }),
    placeholderData: keepPreviousData,
  });
}

export function useSaveAnnouncement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: AnnouncementInput & { id?: string }) =>
      id
        ? api<Announcement>(`/announcements/${id}`, { method: "PUT", body })
        : api<Announcement>("/announcements", { method: "POST", body }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: announcementKeys.all });
      toast.success("Announcement saved");
    },
  });
}

export function useDeleteAnnouncement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<null>(`/announcements/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: announcementKeys.all });
      toast.success("Announcement deleted");
    },
  });
}
