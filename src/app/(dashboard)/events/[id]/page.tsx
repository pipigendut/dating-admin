import type { Metadata } from "next";
import { Suspense } from "react";

import { PermissionGate } from "@/components/layout/permission-gate";
import { Skeleton } from "@/components/ui/skeleton";
import { EventDetail } from "@/features/events/components/event-detail";

export const metadata: Metadata = { title: "Event" };

async function Detail({ params }: { params: PageProps<"/events/[id]">["params"] }) {
  const { id } = await params;
  return <EventDetail id={id} />;
}

export default function EventPage({ params }: PageProps<"/events/[id]">) {
  return (
    <PermissionGate permission="events.view">
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Detail params={params} />
      </Suspense>
    </PermissionGate>
  );
}
