import type { Metadata } from "next";
import { Suspense } from "react";

import { PermissionGate } from "@/components/layout/permission-gate";
import { Skeleton } from "@/components/ui/skeleton";
import { UserDetailView } from "@/features/users/components/user-detail";

export const metadata: Metadata = { title: "User" };

async function UserDetail({ params }: { params: PageProps<"/users/[id]">["params"] }) {
  const { id } = await params;
  return <UserDetailView id={id} />;
}

export default function UserPage({ params }: PageProps<"/users/[id]">) {
  return (
    <PermissionGate permission="users.view">
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <UserDetail params={params} />
      </Suspense>
    </PermissionGate>
  );
}
