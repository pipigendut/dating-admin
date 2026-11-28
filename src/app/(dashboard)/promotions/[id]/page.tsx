import type { Metadata } from "next";
import { Suspense } from "react";

import { PermissionGate } from "@/components/layout/permission-gate";
import { Skeleton } from "@/components/ui/skeleton";
import { PromotionDetail } from "@/features/promotions/components/promotion-detail";

export const metadata: Metadata = { title: "Promotion" };

async function Detail({ params }: { params: PageProps<"/promotions/[id]">["params"] }) {
  const { id } = await params;
  return <PromotionDetail id={id} />;
}

export default function PromotionPage({ params }: PageProps<"/promotions/[id]">) {
  return (
    <PermissionGate permission="promotions.view">
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Detail params={params} />
      </Suspense>
    </PermissionGate>
  );
}
