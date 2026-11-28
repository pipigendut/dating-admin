import type { Metadata } from "next";
import { Suspense } from "react";

import { PermissionGate } from "@/components/layout/permission-gate";
import { AnnouncementsView } from "@/features/announcements/components/announcements-view";

export const metadata: Metadata = { title: "Announcements" };

export default function AnnouncementsPage() {
  return (
    <PermissionGate permission="announcements.view">
      <Suspense>
        <AnnouncementsView />
      </Suspense>
    </PermissionGate>
  );
}
