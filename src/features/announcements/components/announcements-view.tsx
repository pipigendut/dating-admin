"use client";

import { Megaphone, Pencil, Plus, Trash2 } from "lucide-react";

import { Can } from "@/components/shared/can";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FormDialog } from "@/components/shared/form-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { SafeImage } from "@/components/shared/safe-image";
import { ErrorState, TableEmpty, TableSkeleton } from "@/components/shared/states";
import { AnnouncementStatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAnnouncements, useDeleteAnnouncement } from "@/features/announcements/api";
import { audienceLabel, frequencyLabel } from "@/features/announcements/format";
import { usePermission } from "@/features/auth/api";
import { useUrlState } from "@/hooks/use-url-state";
import type { Announcement } from "@/lib/api/types";
import { formatDate, formatNumber, periodLabel } from "@/lib/format";

import { AnnouncementForm } from "./announcement-form";

function RowActions({ announcement }: { announcement: Announcement }) {
  const remove = useDeleteAnnouncement();
  return (
    <div className="flex justify-end">
      <FormDialog
        trigger={
          <Button variant="ghost" size="icon" aria-label={`Edit ${announcement.title}`}>
            <Pencil />
          </Button>
        }
        title="Edit announcement"
        className="sm:max-w-xl"
      >
        {(close) => <AnnouncementForm announcement={announcement} onDone={close} />}
      </FormDialog>
      <ConfirmDialog
        trigger={
          <Button variant="ghost" size="icon" aria-label={`Delete ${announcement.title}`}>
            <Trash2 />
          </Button>
        }
        title="Delete this announcement?"
        description="It stops showing in the app, and its image and view count are deleted. To stop it for now, pause it instead."
        confirmLabel="Delete"
        destructive
        onConfirm={() => remove.mutateAsync(announcement.id)}
      />
    </div>
  );
}

export function AnnouncementsView() {
  const url = useUrlState();
  const page = url.getNumber("page", 1);
  const { data, error, isPending } = useAnnouncements({ page, page_size: 20 });
  const canManage = usePermission("announcements.manage");
  const columns = canManage ? 9 : 8;

  return (
    <>
      <PageHeader
        title="Announcements"
        description="The popup the app shows on start: news, what's new, events."
        actions={
          <Can permission="announcements.manage">
            <FormDialog
              trigger={
                <Button>
                  <Plus /> New announcement
                </Button>
              }
              title="New announcement"
              className="sm:max-w-xl"
            >
              {(close) => <AnnouncementForm onDone={close} />}
            </FormDialog>
          </Can>
        }
      />

      {error && <ErrorState error={error} />}

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Audience</TableHead>
              <TableHead>Shown</TableHead>
              <TableHead>Period</TableHead>
              <TableHead className="text-right">Priority</TableHead>
              <TableHead className="text-right">Views</TableHead>
              <TableHead>Created</TableHead>
              {canManage && <TableHead className="w-24" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? (
              <TableSkeleton columns={columns} />
            ) : data?.items.length === 0 ? (
              <TableEmpty columns={columns} title="No announcements" />
            ) : (
              data?.items.map((a) => (
                <TableRow key={a.id}>
                  <TableCell>
                    <div className="flex max-w-72 items-center gap-3">
                      {a.image_url ? (
                        <SafeImage src={a.image_url} alt="" className="size-10 shrink-0 rounded border object-cover" />
                      ) : (
                        <div className="bg-muted text-muted-foreground flex size-10 shrink-0 items-center justify-center rounded border">
                          <Megaphone className="size-4" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="truncate font-medium">{a.title}</div>
                        {a.cta_label && (
                          <div className="text-muted-foreground truncate text-xs">Button: {a.cta_label}</div>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <AnnouncementStatusBadge status={a.status} />
                  </TableCell>
                  <TableCell>{audienceLabel(a.audience)}</TableCell>
                  <TableCell>{frequencyLabel(a.frequency)}</TableCell>
                  <TableCell className="text-muted-foreground">{periodLabel(a)}</TableCell>
                  <TableCell className="text-right tabular-nums">{a.priority}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatNumber(a.view_count)}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(a.created_at)}</TableCell>
                  {canManage && (
                    <TableCell>
                      <RowActions announcement={a} />
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {data && (
        <Pagination
          page={data.page}
          pageSize={data.page_size}
          total={data.total}
          onPageChange={(p) => url.set({ page: p })}
        />
      )}
    </>
  );
}
