import type { Metadata } from "next";

import { PermissionGate } from "@/components/layout/permission-gate";
import { MethodsView } from "@/features/payments/components/methods-view";

export const metadata: Metadata = { title: "Payment methods" };

export default function PaymentMethodsPage() {
  return (
    <PermissionGate permission="payments.view">
      <MethodsView />
    </PermissionGate>
  );
}
