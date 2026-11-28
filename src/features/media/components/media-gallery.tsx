"use client";

import { FileVideo, Trash2 } from "lucide-react";
import Link from "next/link";

import { SafeImage } from "@/components/shared/safe-image";
import { Can } from "@/components/shared/can";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useDeleteMedia, useMediaList } from "@/features/media/api";
import { useUrlState } from "@/hooks/use-url-state";
import type { Media, MediaKind, MediaPurpose } from "@/lib/api/types";
import { formatBytes, formatRelative, humanize } from "@/lib/format";

const ANY = "any";
const PURPOSES: MediaPurpose[] = [
  "profile_photo",
  "chat_attachment",
  "verification_selfie",
  "announcement_image",
  "event_cover",
];
const KINDS: MediaKind[] = ["image", "gif", "video"];

function MediaCard({ media }: { media: Media }) {
  const remove = useDeleteMedia();
  return (
    <Card className="gap-0 overflow-hidden p-0">
      <a href={media.url} target="_blank" rel="noreferrer" className="bg-muted block">
        {media.kind === "video" ? (
          <div className="text-muted-foreground flex aspect-square items-center justify-center">
            <FileVideo className="size-10" />
          </div>
        ) : (
          <SafeImage src={media.url} alt="" loading="lazy" className="aspect-square w-full object-cover" />
        )}
      </a>
      <div className="space-y-2 p-3 text-xs">
        <div className="flex items-center justify-between gap-2">
          <Badge variant="outline">{humanize(media.purpose)}</Badge>
          <span className="text-muted-foreground">{formatBytes(media.size_bytes)}</span>
        </div>
        <div className="text-muted-foreground flex items-center justify-between gap-2">
          <span>{formatRelative(media.created_at)}</span>
          {media.owner_id && (
            <Link href={`/users/${media.owner_id}`} className="underline">
              Owner
            </Link>
          )}
        </div>
        {media.purpose !== "verification_selfie" && (
          <Can permission="media.delete">
            <ConfirmDialog
              trigger={
                <Button variant="destructive" size="sm" className="w-full">
                  <Trash2 /> Delete
                </Button>
              }
              title="Delete this file?"
              description="It is removed from storage and from wherever it is used: a profile photo disappears, a chat attachment shows as unavailable. This cannot be undone."
              confirmLabel="Delete"
              destructive
              onConfirm={() => remove.mutateAsync(media.id)}
            />
          </Can>
        )}
      </div>
    </Card>
  );
}

export function MediaGallery() {
  const url = useUrlState();
  const page = url.getNumber("page", 1);
  const purpose = url.get("purpose") as MediaPurpose | undefined;
  const kind = url.get("kind") as MediaKind | undefined;
  const ownerId = url.get("owner_id");
  const { data, error, isPending } = useMediaList({ page, page_size: 24, purpose, kind, owner_id: ownerId });

  return (
    <>
      <PageHeader title="Media" description="Uploaded photos, videos and GIFs, newest first." />

      <div className="flex flex-wrap items-center gap-2">
        <Select value={purpose ?? ANY} onValueChange={(v) => url.set({ purpose: v === ANY ? undefined : v })}>
          <SelectTrigger className="w-52" aria-label="Purpose">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY}>Any purpose</SelectItem>
            {PURPOSES.map((p) => (
              <SelectItem key={p} value={p}>
                {humanize(p)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={kind ?? ANY} onValueChange={(v) => url.set({ kind: v === ANY ? undefined : v })}>
          <SelectTrigger className="w-40" aria-label="Kind">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY}>Any kind</SelectItem>
            {KINDS.map((k) => (
              <SelectItem key={k} value={k}>
                {humanize(k)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {ownerId && (
          <Button variant="outline" size="sm" onClick={() => url.set({ owner_id: undefined })}>
            One user only · clear
          </Button>
        )}
      </div>

      {error && <ErrorState error={error} />}

      {isPending ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {Array.from({ length: 12 }, (_, i) => (
            <Skeleton key={i} className="aspect-square" />
          ))}
        </div>
      ) : data?.items.length === 0 ? (
        <EmptyState title="No files" description="Nothing matches these filters." />
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {data?.items.map((m) => (
            <MediaCard key={m.id} media={m} />
          ))}
        </div>
      )}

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
