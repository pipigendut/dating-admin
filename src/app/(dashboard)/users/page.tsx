import type { Metadata } from "next";
import { Suspense } from "react";

import { PermissionGate } from "@/components/layout/permission-gate";
import { UsersTable } from "@/features/users/components/users-table";

export const metadata: Metadata = { title: "Users" };

export default function UsersPage() {
  return (
    <PermissionGate permission="users.view">
      <Suspense>
        <UsersTable />
      </Suspense>
    </PermissionGate>
  );
}
