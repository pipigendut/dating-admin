import type { Metadata } from "next";
import { Suspense } from "react";

import { PermissionGate } from "@/components/layout/permission-gate";
import { Skeleton } from "@/components/ui/skeleton";
import { ReportReview } from "@/features/reports/components/report-review";

export const metadata: Metadata = { title: "Review report" };

async function Review({ params }: { params: PageProps<"/reports/[id]">["params"] }) {
  const { id } = await params;
  return <ReportReview id={id} />;
}

export default function ReportPage({ params }: PageProps<"/reports/[id]">) {
  return (
    <PermissionGate permission="reports.view">
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Review params={params} />
      </Suspense>
    </PermissionGate>
  );
}
