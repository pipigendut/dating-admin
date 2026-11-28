"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { api } from "@/lib/api/client";
import type {
  ConsumablePackage,
  PageQuery,
  Paginated,
  Plan,
  PlanFeature,
  PlanPrice,
  UserSubscription,
} from "@/lib/api/types";

export const catalogKeys = {
  plans: ["plans"] as const,
  packages: ["packages"] as const,
  subscriptions: (filters: PageQuery & { active?: boolean }) => ["subscriptions", filters] as const,
};

export interface PlanInput {
  name: string;
  is_active: boolean;
  rank: number;
  prices: Omit<PlanPrice, "id">[];
  features: Omit<PlanFeature, "id">[];
}

export type PackageInput = Omit<ConsumablePackage, "id">;

export function usePlans() {
  return useQuery({ queryKey: catalogKeys.plans, queryFn: () => api<Plan[]>("/plans") });
}

export function useSavePlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: PlanInput & { id?: string }) =>
      id ? api<Plan>(`/plans/${id}`, { method: "PUT", body }) : api<Plan>("/plans", { method: "POST", body }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: catalogKeys.plans });
      toast.success("Plan saved");
    },
  });
}

export function usePackages() {
  return useQuery({ queryKey: catalogKeys.packages, queryFn: () => api<ConsumablePackage[]>("/packages") });
}

export function useSavePackage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: PackageInput & { id?: string }) =>
      id
        ? api<ConsumablePackage>(`/packages/${id}`, { method: "PUT", body })
        : api<ConsumablePackage>("/packages", { method: "POST", body }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: catalogKeys.packages });
      toast.success("Package saved");
    },
  });
}

export function useDeletePackage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<null>(`/packages/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: catalogKeys.packages });
      toast.success("Package deleted");
    },
  });
}

export function useUserSubscriptions(filters: PageQuery & { active?: boolean }) {
  return useQuery({
    queryKey: catalogKeys.subscriptions(filters),
    queryFn: () => api<Paginated<UserSubscription>>("/subscriptions", { query: { ...filters } }),
    placeholderData: keepPreviousData,
  });
}
