"use client";

import { Plus } from "lucide-react";
import Link from "next/link";

import { Can } from "@/components/shared/can";
import { FormDialog } from "@/components/shared/form-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { SafeImage } from "@/components/shared/safe-image";
import { ErrorState, TableEmpty, TableSkeleton } from "@/components/shared/states";
import { EventStatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useEvents } from "@/features/events/api";
import { useUrlState } from "@/hooks/use-url-state";
import type { EventStatus } from "@/lib/api/types";
import { formatDateTime } from "@/lib/format";

import { EventForm } from "./event-form";

const TABS: { value: EventStatus | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "draft", label: "Draft" },
  { value: "published", label: "Published" },
  { value: "ongoing", label: "Ongoing" },
  { value: "ended", label: "Ended" },
  { value: "cancelled", label: "Cancelled" },
];
const COLUMNS = 4;

export function EventsView() {
  const url = useUrlState();
  const tab = (url.get("status") as EventStatus | undefined) ?? "all";
  const search = url.get("search") ?? "";
  const page = url.getNumber("page", 1);
  const { data, error, isPending } = useEvents({
    status: tab === "all" ? undefined : tab,
    search: search || undefined,
    page,
    page_size: 20,
  });

  return (
    <>
      <PageHeader
        title="Events"
        description="Isolated spaces with their own participants, run by organizers."
        actions={
          <Can permission="events.manage">
            <FormDialog
              trigger={
                <Button>
                  <Plus /> New event
                </Button>
              }
              title="New event"
              description="It starts as a draft. Assign an organizer, then publish it."
              className="sm:max-w-xl"
            >
              {(close) => <EventForm onDone={close} />}
            </FormDialog>
          </Can>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <Tabs value={tab} onValueChange={(v) => url.set({ status: v === "all" ? undefined : v })}>
          <TabsList>
            {TABS.map((t) => (
              <TabsTrigger key={t.value} value={t.value}>
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <Input
          placeholder="Search by title"
          className="max-w-64"
          defaultValue={search}
          onChange={(e) => url.set({ search: e.target.value })}
        />
      </div>

      {error && <ErrorState error={error} />}

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Event</TableHead>
              <TableHead>Starts</TableHead>
              <TableHead>Theme</TableHead>
              <TableHead className="text-right">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? (
              <TableSkeleton columns={COLUMNS} />
            ) : data?.items.length === 0 ? (
              <TableEmpty columns={COLUMNS} title="No events" />
            ) : (
              data?.items.map((e) => (
                <TableRow key={e.id} className="relative">
                  <TableCell>
                    <Link href={`/events/${e.id}`} className="flex items-center gap-3 after:absolute after:inset-0">
                      {e.cover ? (
                        <SafeImage src={e.cover.url} alt="" className="size-10 rounded object-cover" />
                      ) : (
                        <div className="size-10 rounded" style={{ background: e.primary_color }} />
                      )}
                      <div>
                        <div className="font-medium">{e.title}</div>
                        <div className="text-muted-foreground text-xs">{e.location || "No location"}</div>
                      </div>
                    </Link>
                  </TableCell>
                  <TableCell>{formatDateTime(e.starts_at)}</TableCell>
                  <TableCell>
                    <span className="flex gap-1" aria-label={`${e.primary_color} and ${e.secondary_color}`}>
                      <span className="size-5 rounded border" style={{ background: e.primary_color }} />
                      <span className="size-5 rounded border" style={{ background: e.secondary_color }} />
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <EventStatusBadge status={e.status} />
                  </TableCell>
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
