import type { Metadata } from "next";
import { Suspense } from "react";

import { PermissionGate } from "@/components/layout/permission-gate";
import { AdsView } from "@/features/ads/components/ads-view";

export const metadata: Metadata = { title: "Advertisements" };

export default function AdsPage() {
  return (
    <PermissionGate permission="ads.view">
      <Suspense>
        <AdsView />
      </Suspense>
    </PermissionGate>
  );
}
