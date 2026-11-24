import type { Metadata } from "next";
import { Suspense } from "react";

import { PermissionGate } from "@/components/layout/permission-gate";
import { AuditLogView } from "@/features/audit/components/audit-log-view";

export const metadata: Metadata = { title: "Audit log" };

export default function Page() {
  return (
    <PermissionGate permission="audit.view">
      <Suspense>
        <AuditLogView />
      </Suspense>
    </PermissionGate>
  );
}
