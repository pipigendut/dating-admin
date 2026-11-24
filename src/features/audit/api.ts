"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { api } from "@/lib/api/client";
import type { AuditFilters, AuditLog, Paginated } from "@/lib/api/types";

export function useAuditLogs(filters: AuditFilters) {
  return useQuery({
    queryKey: ["audit-logs", filters],
    queryFn: ({ signal }) => api<Paginated<AuditLog>>("/audit-logs", { query: { ...filters }, signal }),
    placeholderData: keepPreviousData,
  });
}
