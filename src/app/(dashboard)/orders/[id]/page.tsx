import type { Metadata } from "next";
import { Suspense } from "react";

import { PermissionGate } from "@/components/layout/permission-gate";
import { Skeleton } from "@/components/ui/skeleton";
import { OrderDetail } from "@/features/payments/components/order-detail";

export const metadata: Metadata = { title: "Order" };

async function Detail({ params }: { params: PageProps<"/orders/[id]">["params"] }) {
  const { id } = await params;
  return <OrderDetail id={id} />;
}

export default function OrderPage({ params }: PageProps<"/orders/[id]">) {
  return (
    <PermissionGate permission="payments.view">
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Detail params={params} />
      </Suspense>
    </PermissionGate>
  );
}
