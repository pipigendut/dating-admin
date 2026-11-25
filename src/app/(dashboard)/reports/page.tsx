import type { Metadata } from "next";
import { Suspense } from "react";

import { PermissionGate } from "@/components/layout/permission-gate";
import { ReportQueue } from "@/features/reports/components/report-queue";

export const metadata: Metadata = { title: "Reports" };

export default function ReportsPage() {
  return (
    <PermissionGate permission="reports.view">
      <Suspense>
        <ReportQueue />
      </Suspense>
    </PermissionGate>
  );
}
