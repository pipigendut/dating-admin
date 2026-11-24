import type { Metadata } from "next";

import { PermissionGate } from "@/components/layout/permission-gate";
import { RolesView } from "@/features/admins/components/roles-view";

export const metadata: Metadata = { title: "Roles" };

export default function Page() {
  return (
    <PermissionGate permission="roles.view">
      <RolesView />
    </PermissionGate>
  );
}
