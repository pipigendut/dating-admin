"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { api } from "@/lib/api/client";
import type { ConfigEntry, JsonValue, RateLimit } from "@/lib/api/types";

export const configKeys = {
  all: ["configs"] as const,
  list: ["configs", "list"] as const,
  rateLimits: ["configs", "rate-limits"] as const,
};

/** The config key that holds rate limit overrides. */
export const RATE_LIMITS_KEY = "rate_limits";

export function useConfigs() {
  return useQuery({ queryKey: configKeys.list, queryFn: () => api<ConfigEntry[]>("/configs") });
}

export function useRateLimits() {
  return useQuery({ queryKey: configKeys.rateLimits, queryFn: () => api<RateLimit[]>("/configs/rate-limits") });
}

/** Each config mutation returns the full, updated list. */
function useConfigMutation<V>(request: (vars: V) => Promise<ConfigEntry[]>, success: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: (configs) => {
      queryClient.setQueryData(configKeys.list, configs);
      // What applies now follows the configs (rate limits, for one).
      void queryClient.invalidateQueries({ queryKey: configKeys.rateLimits });
      void queryClient.invalidateQueries({ queryKey: ["overview"] });
      toast.success(success);
    },
  });
}

export const useUpdateConfig = () =>
  useConfigMutation(
    ({ key, value }: { key: string; value: JsonValue }) =>
      api(`/configs/${encodeURIComponent(key)}`, { method: "PUT", body: { value } }),
    "Config saved",
  );

export const useReloadConfigs = () =>
  useConfigMutation(() => api("/configs/reload", { method: "POST" }), "Configs reloaded");
export const useResetConfigs = () =>
  useConfigMutation(() => api("/configs/reset", { method: "POST" }), "Configs reset to defaults");

/** The configs that choose the email provider; the fallback may be "none". */
export const EMAIL_PROVIDER_KEYS = ["email_provider", "email_fallback_provider"];
export const NO_EMAIL_FALLBACK = "none";

export interface TestEmailInput {
  to: string;
  /** Empty for the selected email_provider. */
  provider?: string;
}

/** The provider that sent the test email, and its ID of the message. */
export interface TestEmailResult {
  provider: string;
  message_id: string;
}

/**
 * Sends a test email right away (not queued), so a provider can be checked
 * before switching to it. A provider that refuses answers 400 with its
 * reason; the dialog shows it.
 */
export function useSendTestEmail() {
  return useMutation({
    mutationFn: ({ to, provider }: TestEmailInput) =>
      api<TestEmailResult>("/configs/email/test", { method: "POST", body: { to, ...(provider ? { provider } : {}) } }),
    meta: { silent: true },
  });
}
