"use client";

import { useQuery } from "@tanstack/react-query";

import { api } from "@/lib/api/client";
import type { Overview } from "@/lib/api/types";

export function useOverview(days: number) {
  return useQuery({
    queryKey: ["overview", days],
    queryFn: () => api<Overview>("/overview", { query: { days } }),
    refetchInterval: 60_000,
  });
}
