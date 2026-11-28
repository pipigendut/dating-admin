"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { api } from "@/lib/api/client";
import type {
  ConsumableItem,
  PageQuery,
  Paginated,
  Plan,
  PlanFeature,
  Product,
  ProductKind,
  UserSubscription,
} from "@/lib/api/types";

export const catalogKeys = {
  plans: ["plans"] as const,
  products: ["products"] as const,
  subscriptions: (filters: PageQuery & { active?: boolean }) => ["subscriptions", filters] as const,
};

export interface PlanInput {
  name: string;
  is_active: boolean;
  rank: number;
  features: Omit<PlanFeature, "id">[];
}

/**
 * A product as the save request wants it: plan_id and days for a
 * subscription, item_type and amount for a consumable. Empty store product
 * IDs mean it is not sold in that store.
 */
export interface ProductInput {
  code: string;
  name: string;
  kind: ProductKind;
  plan_id: string | null;
  days: number;
  item_type: ConsumableItem | "";
  amount: number;
  price: number;
  currency: string;
  apple_product_id: string;
  google_product_id: string;
  is_active: boolean;
  sort_order: number;
}

/** The editable part of a product, as the save request wants it. */
export function toProductInput(p: Product): ProductInput {
  return {
    code: p.code,
    name: p.name,
    kind: p.kind,
    plan_id: p.plan_id,
    days: p.days ?? 0,
    item_type: p.item_type ?? "",
    amount: p.amount ?? 0,
    price: p.price,
    currency: p.currency,
    apple_product_id: p.apple_product_id ?? "",
    google_product_id: p.google_product_id ?? "",
    is_active: p.is_active,
    sort_order: p.sort_order,
  };
}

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

/** Every product, on sale or not. */
export function useProducts() {
  return useQuery({ queryKey: catalogKeys.products, queryFn: () => api<Product[]>("/products") });
}

function saveProduct({ id, ...body }: ProductInput & { id?: string }) {
  return id
    ? api<Product>(`/products/${id}`, { method: "PUT", body })
    : api<Product>("/products", { method: "POST", body });
}

/**
 * Creates or edits a product. A code or store product ID another product
 * uses is refused (409), as is a new code or kind on an edit (400). The form
 * shows the errors itself.
 */
export function useSaveProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: saveProduct,
    meta: { silent: true },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: catalogKeys.products });
      toast.success("Product saved");
    },
  });
}

/** Puts a product on sale or takes it off; people who bought it keep what they bought. */
export function useSetProductActive() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ product, is_active }: { product: Product; is_active: boolean }) =>
      saveProduct({ id: product.id, ...toProductInput(product), is_active }),
    onSuccess: (product) => {
      void queryClient.invalidateQueries({ queryKey: catalogKeys.products });
      toast.success(product.is_active ? `${product.name} is on sale` : `${product.name} is off`);
    },
  });
}

/**
 * Deletes a product nobody bought; one with orders is refused (409) and must
 * be switched off instead. The delete dialog shows the errors itself.
 */
export function useDeleteProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<null>(`/products/${id}`, { method: "DELETE" }),
    meta: { silent: true },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: catalogKeys.products });
      toast.success("Product deleted");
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
