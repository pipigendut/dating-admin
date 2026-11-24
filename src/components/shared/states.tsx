import { AlertCircle, Inbox } from "lucide-react";
import type { ReactNode } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { TableCell, TableRow } from "@/components/ui/table";
import { errorMessage } from "@/lib/api/client";

export function EmptyState({ title, description }: { title: string; description?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
      <Inbox className="text-muted-foreground size-8" />
      <p className="font-medium">{title}</p>
      {description && <p className="text-muted-foreground max-w-sm text-sm">{description}</p>}
    </div>
  );
}

export function ErrorState({ error }: { error: unknown }) {
  return (
    <div className="border-destructive/30 bg-destructive/5 text-destructive flex items-center gap-2 rounded-lg border p-4 text-sm">
      <AlertCircle className="size-4 shrink-0" />
      {errorMessage(error)}
    </div>
  );
}

/** Placeholder rows while a table loads. */
export function TableSkeleton({ rows = 6, columns }: { rows?: number; columns: number }) {
  return Array.from({ length: rows }, (_, r) => (
    <TableRow key={r}>
      {Array.from({ length: columns }, (_, c) => (
        <TableCell key={c}>
          <Skeleton className="h-5 w-full max-w-40" />
        </TableCell>
      ))}
    </TableRow>
  ));
}

/** Shown in place of a table body when there is nothing to list. */
export function TableEmpty({
  columns,
  title,
  description,
}: {
  columns: number;
  title: string;
  description?: ReactNode;
}) {
  return (
    <TableRow>
      <TableCell colSpan={columns}>
        <EmptyState title={title} description={description} />
      </TableCell>
    </TableRow>
  );
}
