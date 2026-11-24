import type { Metadata } from "next";
import { Suspense } from "react";

import { PermissionGate } from "@/components/layout/permission-gate";
import { SubscriptionsView } from "@/features/catalog/components/subscriptions-view";

export const metadata: Metadata = { title: "Subscriptions" };

export default function SubscriptionsPage() {
  return (
    <PermissionGate permission="subscriptions.view">
      <Suspense>
        <SubscriptionsView />
      </Suspense>
    </PermissionGate>
  );
}
