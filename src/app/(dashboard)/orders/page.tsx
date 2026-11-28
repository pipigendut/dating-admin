import type { Metadata } from "next";
import { Suspense } from "react";

import { PermissionGate } from "@/components/layout/permission-gate";
import { OrdersView } from "@/features/payments/components/orders-view";

export const metadata: Metadata = { title: "Orders" };

export default function OrdersPage() {
  return (
    <PermissionGate permission="payments.view">
      <Suspense>
        <OrdersView />
      </Suspense>
    </PermissionGate>
  );
}
