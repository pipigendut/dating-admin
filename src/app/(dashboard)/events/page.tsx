import type { Metadata } from "next";
import { Suspense } from "react";

import { PermissionGate } from "@/components/layout/permission-gate";
import { EventsView } from "@/features/events/components/events-view";

export const metadata: Metadata = { title: "Events" };

export default function EventsPage() {
  return (
    <PermissionGate permission="events.view">
      <Suspense>
        <EventsView />
      </Suspense>
    </PermissionGate>
  );
}
