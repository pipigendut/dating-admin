import type { Metadata } from "next";
import { Suspense } from "react";

import { PermissionGate } from "@/components/layout/permission-gate";
import { PromotionsView } from "@/features/promotions/components/promotions-view";

export const metadata: Metadata = { title: "Promotions" };

export default function PromotionsPage() {
  return (
    <PermissionGate permission="promotions.view">
      <Suspense>
        <PromotionsView />
      </Suspense>
    </PermissionGate>
  );
}
