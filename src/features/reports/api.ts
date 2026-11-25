"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { userKeys } from "@/features/users/api";
import { api } from "@/lib/api/client";
import type { Paginated, Report, ReportDetail, ReportFilters } from "@/lib/api/types";

export const reportKeys = {
  all: ["reports"] as const,
  list: (filters: ReportFilters) => [...reportKeys.all, "list", filters] as const,
  detail: (id: string) => [...reportKeys.all, "detail", id] as const,
};

export function useReports(filters: ReportFilters, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: reportKeys.list(filters),
    queryFn: ({ signal }) => api<Paginated<Report>>("/reports", { query: { ...filters }, signal }),
    placeholderData: keepPreviousData,
    // New reports keep arriving while the queue is open.
    refetchInterval: filters.status === "open" ? 30_000 : false,
    enabled: options.enabled,
  });
}

export function useReport(id: string) {
  return useQuery({ queryKey: reportKeys.detail(id), queryFn: () => api<ReportDetail>(`/reports/${id}`) });
}

export function useDismissReport(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (note: string) => api<ReportDetail>(`/reports/${id}/dismiss`, { method: "POST", body: { note } }),
    onSuccess: (report) => {
      queryClient.setQueryData(reportKeys.detail(id), report);
      void queryClient.invalidateQueries({ queryKey: [...reportKeys.all, "list"] });
      toast.success("Report dismissed");
    },
  });
}

export interface ActOnReport {
  user_id: string;
  ban_reason: string;
  note: string;
}

export function useActOnReport(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: ActOnReport) =>
      api<{ reports_closed: number }>(`/reports/${id}/action`, { method: "POST", body }),
    onSuccess: ({ reports_closed }, { user_id }) => {
      // Other reports on the same target were closed too, and the user is banned.
      void queryClient.invalidateQueries({ queryKey: reportKeys.all });
      void queryClient.invalidateQueries({ queryKey: userKeys.detail(user_id) });
      void queryClient.invalidateQueries({ queryKey: [...userKeys.all, "list"] });
      toast.success(
        reports_closed > 1 ? `User banned; ${reports_closed} open reports on them were closed` : "User banned",
      );
    },
  });
}
