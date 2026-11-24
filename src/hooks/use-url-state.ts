"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";

type Value = string | number | boolean | undefined | null;

/**
 * Filters and pagination live in the URL, so a filtered view can be shared,
 * bookmarked and survives a reload. Setting a value to undefined/"" removes it;
 * changing any filter resets the page unless the page itself is being set.
 */
export function useUrlState() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const get = useCallback((key: string) => params.get(key) ?? undefined, [params]);

  const getNumber = useCallback(
    (key: string, fallback: number) => {
      const n = Number(params.get(key));
      return Number.isFinite(n) && n > 0 ? n : fallback;
    },
    [params],
  );

  const getBool = useCallback(
    (key: string) => {
      const v = params.get(key);
      return v === "true" ? true : v === "false" ? false : undefined;
    },
    [params],
  );

  const set = useCallback(
    (updates: Record<string, Value>) => {
      const next = new URLSearchParams(params.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (value === undefined || value === null || value === "") next.delete(key);
        else next.set(key, String(value));
      }
      if (!("page" in updates)) next.delete("page");
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [params, pathname, router],
  );

  return { get, getNumber, getBool, set };
}
