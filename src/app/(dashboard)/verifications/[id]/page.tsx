import type { Metadata } from "next";
import { Suspense } from "react";

import { PermissionGate } from "@/components/layout/permission-gate";
import { Skeleton } from "@/components/ui/skeleton";
import { VerificationReview } from "@/features/verifications/components/verification-review";

export const metadata: Metadata = { title: "Review verification" };

async function Review({ params }: { params: PageProps<"/verifications/[id]">["params"] }) {
  const { id } = await params;
  return <VerificationReview id={id} />;
}

export default function VerificationPage({ params }: PageProps<"/verifications/[id]">) {
  return (
    <PermissionGate permission="verifications.view">
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Review params={params} />
      </Suspense>
    </PermissionGate>
  );
}
