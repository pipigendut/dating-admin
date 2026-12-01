"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { api } from "@/lib/api/client";
import type {
  EventComment,
  EventFilters,
  EventInvite,
  EventParticipant,
  EventResult,
  EventVisibility,
  PageQuery,
  Paginated,
  SwipeeEvent,
} from "@/lib/api/types";

export interface EventInput {
  title: string;
  description: string;
  location: string;
  /** Where it happens ("Jakarta"): people filter events by it in the app. */
  city: string;
  starts_at: string;
  ends_at: string;
  quota: number;
  max_quota: number;
  primary_color: string;
  secondary_color: string;
  visibility: EventVisibility;
  cover_media_id: string | null;
}

export const eventKeys = {
  all: ["events"] as const,
  list: (filters: EventFilters) => [...eventKeys.all, "list", filters] as const,
  detail: (id: string) => [...eventKeys.all, "detail", id] as const,
  part: (id: string, part: string, page: PageQuery) => [...eventKeys.all, "detail", id, part, page] as const,
};

export function useEvents(filters: EventFilters) {
  return useQuery({
    queryKey: eventKeys.list(filters),
    queryFn: ({ signal }) => api<Paginated<SwipeeEvent>>("/events", { query: { ...filters }, signal }),
    placeholderData: keepPreviousData,
  });
}

export function useEvent(id: string) {
  return useQuery({ queryKey: eventKeys.detail(id), queryFn: () => api<SwipeeEvent>(`/events/${id}`) });
}

/** Every change returns the updated event: store it and refresh the lists. */
function useEventChange<V>(request: (vars: V) => Promise<SwipeeEvent>, success: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: (event) => {
      queryClient.setQueryData(eventKeys.detail(event.id), event);
      void queryClient.invalidateQueries({ queryKey: [...eventKeys.all, "list"] });
      toast.success(success);
    },
  });
}

export const useSaveEvent = () =>
  useEventChange(
    ({ id, ...body }: EventInput & { id?: string }) =>
      id
        ? api<SwipeeEvent>(`/events/${id}`, { method: "PUT", body })
        : api<SwipeeEvent>("/events", { method: "POST", body }),
    "Event saved",
  );

export type EventAction = "publish" | "start" | "end" | "cancel";

const ACTION_DONE: Record<EventAction, string> = {
  publish: "Event published",
  start: "Event started",
  end: "Event ended; the ranking is frozen",
  cancel: "Event cancelled",
};

export function useEventAction(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (action: EventAction) => api<SwipeeEvent>(`/events/${id}/${action}`, { method: "POST" }),
    onSuccess: (event, action) => {
      queryClient.setQueryData(eventKeys.detail(id), event);
      // Results, participants and the lists may all have changed.
      void queryClient.invalidateQueries({ queryKey: eventKeys.all });
      toast.success(ACTION_DONE[action]);
    },
  });
}

export const useAddOrganizer = (id: string) =>
  useEventChange(
    (userID: string) => api<SwipeeEvent>(`/events/${id}/organizers`, { method: "POST", body: { user_id: userID } }),
    "Organizer added",
  );

export const useRemoveOrganizer = (id: string) =>
  useEventChange(
    (userID: string) => api<SwipeeEvent>(`/events/${id}/organizers/${userID}`, { method: "DELETE" }),
    "Organizer removed",
  );

function usePart<T>(id: string, part: string, page: PageQuery, enabled = true) {
  return useQuery({
    queryKey: eventKeys.part(id, part, page),
    queryFn: () => api<Paginated<T>>(`/events/${id}/${part}`, { query: { ...page } }),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export const useEventParticipants = (id: string, page: PageQuery) =>
  usePart<EventParticipant>(id, "participants", page);
export const useEventInvites = (id: string, page: PageQuery) => usePart<EventInvite>(id, "invites", page);
export const useEventComments = (id: string, page: PageQuery) => usePart<EventComment>(id, "comments", page);
export const useEventResults = (id: string, page: PageQuery, enabled: boolean) =>
  usePart<EventResult>(id, "results", page, enabled);

function useEventRemoval(id: string, path: (target: string) => string, success: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (target: string) => api<null>(`/events/${id}/${path(target)}`, { method: "DELETE" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: eventKeys.detail(id) });
      toast.success(success);
    },
  });
}

export const useRemoveParticipant = (id: string) =>
  useEventRemoval(id, (entityID) => `participants/${entityID}`, "Participant removed");
export const useDeleteEventComment = (id: string) =>
  useEventRemoval(id, (commentID) => `comments/${commentID}`, "Comment deleted");
