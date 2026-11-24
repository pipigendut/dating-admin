"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { api } from "@/lib/api/client";
import type { ConfigEntry, JsonValue } from "@/lib/api/types";

export const configKeys = { all: ["configs"] as const };

export function useConfigs() {
  return useQuery({ queryKey: configKeys.all, queryFn: () => api<ConfigEntry[]>("/configs") });
}

/** Each config mutation returns the full, updated list. */
function useConfigMutation<V>(request: (vars: V) => Promise<ConfigEntry[]>, success: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: (configs) => {
      queryClient.setQueryData(configKeys.all, configs);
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
