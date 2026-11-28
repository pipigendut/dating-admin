"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { api } from "@/lib/api/client";
import type {
  ConsumableItem,
  PageQuery,
  Paginated,
  PromoCode,
  Promotion,
  PromotionDetail,
  PromotionRedemption,
  PromotionTrigger,
} from "@/lib/api/types";

export type RewardInput =
  | { kind: "subscription"; plan_id: string; days: number }
  | { kind: "consumable"; item_type: ConsumableItem; amount: number };

export interface PromotionInput {
  name: string;
  description: string;
  trigger: PromotionTrigger;
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
  max_total: number | null;
  max_per_user: number | null;
  rewards: RewardInput[];
}

/** One custom code, or a number of random ones. */
export type CodesInput =
  | { code: string; max_redemptions: number | null }
  | { count: number; length: number; prefix: string; max_redemptions: number | null };

export interface CodeUpdate {
  is_active: boolean;
  max_redemptions: number | null;
}

export const promotionKeys = {
  all: ["promotions"] as const,
  list: (page: PageQuery) => [...promotionKeys.all, "list", page] as const,
  detail: (id: string) => [...promotionKeys.all, "detail", id] as const,
  redemptions: (id: string, page: PageQuery) => [...promotionKeys.all, "detail", id, "redemptions", page] as const,
};

export function usePromotions(page: PageQuery) {
  return useQuery({
    queryKey: promotionKeys.list(page),
    queryFn: ({ signal }) => api<Paginated<Promotion>>("/promotions", { query: { ...page }, signal }),
    placeholderData: keepPreviousData,
  });
}

export function usePromotion(id: string) {
  return useQuery({ queryKey: promotionKeys.detail(id), queryFn: () => api<PromotionDetail>(`/promotions/${id}`) });
}

export function usePromotionRedemptions(id: string, page: PageQuery) {
  return useQuery({
    queryKey: promotionKeys.redemptions(id, page),
    queryFn: () => api<Paginated<PromotionRedemption>>(`/promotions/${id}/redemptions`, { query: { ...page } }),
    placeholderData: keepPreviousData,
  });
}

/** The editable part of a promotion, as the save request wants it. */
export function toInput(p: PromotionDetail): PromotionInput {
  return {
    name: p.name,
    description: p.description,
    trigger: p.trigger,
    starts_at: p.starts_at,
    ends_at: p.ends_at,
    is_active: p.is_active,
    max_total: p.max_total,
    max_per_user: p.max_per_user,
    rewards: p.rewards.map((r) =>
      r.kind === "subscription"
        ? { kind: r.kind, plan_id: r.plan_id, days: r.days }
        : { kind: r.kind, item_type: r.item_type, amount: r.amount },
    ),
  };
}

export function useSavePromotion(success = "Promotion saved") {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: PromotionInput & { id?: string }) =>
      id
        ? api<PromotionDetail>(`/promotions/${id}`, { method: "PUT", body })
        : api<PromotionDetail>("/promotions", { method: "POST", body }),
    onSuccess: (promotion) => {
      queryClient.setQueryData(promotionKeys.detail(promotion.id), promotion);
      void queryClient.invalidateQueries({ queryKey: [...promotionKeys.all, "list"] });
      toast.success(success);
    },
  });
}

export function useCreateCodes(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { silent: true }, // the dialog shows the error next to its fields
    mutationFn: (body: CodesInput) => api<PromoCode[]>(`/promotions/${id}/codes`, { method: "POST", body }),
    onSuccess: (codes) => {
      void queryClient.invalidateQueries({ queryKey: promotionKeys.all });
      toast.success(codes.length === 1 ? `Code ${codes[0].code} added` : `${codes.length} codes generated`);
    },
  });
}

export function useUpdateCode(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ codeId, ...body }: CodeUpdate & { codeId: string }) =>
      api<PromoCode>(`/promotions/${id}/codes/${codeId}`, { method: "PATCH", body }),
    onSuccess: (code) => {
      queryClient.setQueryData<PromotionDetail>(promotionKeys.detail(id), (p) =>
        p ? { ...p, codes: p.codes.map((c) => (c.id === code.id ? code : c)) } : p,
      );
      toast.success(`Code ${code.code} updated`);
    },
  });
}
