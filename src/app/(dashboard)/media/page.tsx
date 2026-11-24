import type { Metadata } from "next";
import { Suspense } from "react";

import { PermissionGate } from "@/components/layout/permission-gate";
import { MediaGallery } from "@/features/media/components/media-gallery";

export const metadata: Metadata = { title: "Media" };

export default function MediaPage() {
  return (
    <PermissionGate permission="media.view">
      <Suspense>
        <MediaGallery />
      </Suspense>
    </PermissionGate>
  );
}
