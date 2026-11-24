"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { api } from "@/lib/api/client";
import type { Paginated, UserBlocks, UserDetail, UserFilters, UserListItem } from "@/lib/api/types";

export const userKeys = {
  all: ["users"] as const,
  list: (filters: UserFilters) => [...userKeys.all, "list", filters] as const,
  detail: (id: string) => [...userKeys.all, "detail", id] as const,
  blocks: (id: string) => [...userKeys.all, "blocks", id] as const,
};

export function useUsers(filters: UserFilters) {
  return useQuery({
    queryKey: userKeys.list(filters),
    queryFn: ({ signal }) => api<Paginated<UserListItem>>("/users", { query: { ...filters }, signal }),
    placeholderData: keepPreviousData, // keep the table while the next page loads
  });
}

export function useUser(id: string) {
  return useQuery({ queryKey: userKeys.detail(id), queryFn: () => api<UserDetail>(`/users/${id}`) });
}

/** Who the user blocked and who blocked them. */
export function useUserBlocks(id: string) {
  return useQuery({ queryKey: userKeys.blocks(id), queryFn: () => api<UserBlocks>(`/users/${id}/blocks`) });
}

/** Every user action returns the updated user: store it and refresh the lists. */
function useUserAction<V>(id: string, request: (vars: V) => Promise<UserDetail>, success: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: (user) => {
      queryClient.setQueryData(userKeys.detail(id), user);
      void queryClient.invalidateQueries({ queryKey: [...userKeys.all, "list"] });
      toast.success(success);
    },
  });
}

export const useBanUser = (id: string) =>
  useUserAction(id, (reason: string) => api(`/users/${id}/ban`, { method: "POST", body: { reason } }), "User banned");

export const useUnbanUser = (id: string) =>
  useUserAction(id, () => api(`/users/${id}/unban`, { method: "POST" }), "Ban lifted");

export const useGrantSubscription = (id: string) =>
  useUserAction(
    id,
    (body: { plan_id: string; days: number }) => api(`/users/${id}/subscription`, { method: "POST", body }),
    "Subscription granted",
  );

export const useGrantConsumable = (id: string) =>
  useUserAction(
    id,
    (body: { item_type: string; amount: number }) => api(`/users/${id}/consumables`, { method: "POST", body }),
    "Balance updated",
  );
