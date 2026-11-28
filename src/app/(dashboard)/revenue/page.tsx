import type { Metadata } from "next";
import { Suspense } from "react";

import { PermissionGate } from "@/components/layout/permission-gate";
import { RevenueView } from "@/features/payments/components/revenue-view";

export const metadata: Metadata = { title: "Revenue" };

export default function RevenuePage() {
  return (
    <PermissionGate permission="payments.view">
      <Suspense>
        <RevenueView />
      </Suspense>
    </PermissionGate>
  );
}
