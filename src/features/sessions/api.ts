"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { api } from "@/lib/api/client";
import type { AdminSession } from "@/lib/api/types";

/**
 * Sessions of the signed-in admin ("me") or of another admin (their id). The
 * two use different endpoints: your own need no permission, anyone else's
 * need admins.view to list and admins.manage to revoke.
 */
export type SessionOwner = "me" | { adminId: string };

const basePath = (owner: SessionOwner) => (owner === "me" ? "/auth/sessions" : `/admins/${owner.adminId}/sessions`);

export const sessionKeys = {
  all: ["sessions"] as const,
  of: (owner: SessionOwner) => [...sessionKeys.all, owner === "me" ? "me" : owner.adminId] as const,
};

export function useSessions(owner: SessionOwner, enabled = true) {
  return useQuery({
    queryKey: sessionKeys.of(owner),
    queryFn: () => api<AdminSession[]>(basePath(owner)),
    enabled,
  });
}

export function useRevokeSession(owner: SessionOwner) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (sessionId: string) => api<null>(`${basePath(owner)}/${sessionId}`, { method: "DELETE" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: sessionKeys.all });
      toast.success("Session signed out");
    },
  });
}

/** For yourself: every session but this one. For another admin: all of them. */
export function useRevokeAllSessions(owner: SessionOwner) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      api<{ revoked: number }>(owner === "me" ? "/auth/sessions/revoke-others" : `${basePath(owner)}/revoke-all`, {
        method: "POST",
      }),
    onSuccess: ({ revoked }) => {
      void queryClient.invalidateQueries({ queryKey: sessionKeys.all });
      toast.success(revoked === 1 ? "Signed out of 1 session" : `Signed out of ${revoked} sessions`);
    },
  });
}
