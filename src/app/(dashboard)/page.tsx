import type { Metadata } from "next";

import { PermissionGate } from "@/components/layout/permission-gate";
import { OverviewView } from "@/features/overview/components/overview-view";

export const metadata: Metadata = { title: "Overview" };

export default function OverviewPage() {
  return (
    <PermissionGate permission="dashboard.view">
      <OverviewView />
    </PermissionGate>
  );
}
