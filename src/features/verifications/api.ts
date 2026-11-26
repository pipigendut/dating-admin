"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { api } from "@/lib/api/client";
import type { Paginated, Verification, VerificationFilters } from "@/lib/api/types";

export const verificationKeys = {
  all: ["verifications"] as const,
  list: (filters: VerificationFilters) => [...verificationKeys.all, "list", filters] as const,
  detail: (id: string) => [...verificationKeys.all, "detail", id] as const,
};

export function useVerifications(filters: VerificationFilters) {
  return useQuery({
    queryKey: verificationKeys.list(filters),
    queryFn: ({ signal }) => api<Paginated<Verification>>("/verifications", { query: { ...filters }, signal }),
    placeholderData: keepPreviousData,
    // New requests keep arriving while the queue is open.
    refetchInterval: filters.status === "pending" ? 30_000 : false,
  });
}

export function useVerification(id: string) {
  return useQuery({ queryKey: verificationKeys.detail(id), queryFn: () => api<Verification>(`/verifications/${id}`) });
}

function useDecision<V>(id: string, request: (vars: V) => Promise<Verification>, success: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: (verification) => {
      queryClient.setQueryData(verificationKeys.detail(id), verification);
      void queryClient.invalidateQueries({ queryKey: [...verificationKeys.all, "list"] });
      void queryClient.invalidateQueries({ queryKey: ["overview"] });
      toast.success(success);
    },
  });
}

export const useApproveVerification = (id: string) =>
  useDecision(id, () => api(`/verifications/${id}/approve`, { method: "POST" }), "Verification approved");

export const useRejectVerification = (id: string) =>
  useDecision(
    id,
    (note: string) => api(`/verifications/${id}/reject`, { method: "POST", body: { note } }),
    "Verification rejected",
  );

/** Deletes the selfie of a decided request (biometric data). The request stays. */
export const useDeleteVerificationSelfie = (id: string) =>
  useDecision(id, () => api(`/verifications/${id}/selfie`, { method: "DELETE" }), "Selfie deleted");
