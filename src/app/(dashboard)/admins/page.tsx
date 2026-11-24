import type { Metadata } from "next";
import { Suspense } from "react";

import { PermissionGate } from "@/components/layout/permission-gate";
import { AdminsView } from "@/features/admins/components/admins-view";

export const metadata: Metadata = { title: "Admins" };

export default function Page() {
  return (
    <PermissionGate permission="admins.view">
      <Suspense>
        <AdminsView />
      </Suspense>
    </PermissionGate>
  );
}
