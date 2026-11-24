import type { Metadata } from "next";
import { Suspense } from "react";

import { PermissionGate } from "@/components/layout/permission-gate";
import { VerificationQueue } from "@/features/verifications/components/verification-queue";

export const metadata: Metadata = { title: "Verifications" };

export default function VerificationsPage() {
  return (
    <PermissionGate permission="verifications.view">
      <Suspense>
        <VerificationQueue />
      </Suspense>
    </PermissionGate>
  );
}
