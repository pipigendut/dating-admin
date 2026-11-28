import type { Metadata } from "next";

import { PermissionGate } from "@/components/layout/permission-gate";
import { ProductsView } from "@/features/catalog/components/products-view";

export const metadata: Metadata = { title: "Products" };

export default function ProductsPage() {
  return (
    <PermissionGate permission="subscriptions.view">
      <ProductsView />
    </PermissionGate>
  );
}
