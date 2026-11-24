import type { Metadata } from "next";

import { PermissionGate } from "@/components/layout/permission-gate";
import { ConfigsView } from "@/features/configs/components/configs-view";

export const metadata: Metadata = { title: "App configs" };

export default function ConfigsPage() {
  return (
    <PermissionGate permission="configs.view">
      <ConfigsView />
    </PermissionGate>
  );
}
