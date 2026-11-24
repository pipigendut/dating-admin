"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";

import { Can } from "@/components/shared/can";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FormDialog } from "@/components/shared/form-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { ErrorState, TableEmpty, TableSkeleton } from "@/components/shared/states";
import { ToneBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAds, useDeleteAd } from "@/features/ads/api";
import { useMeta } from "@/features/auth/api";
import { useUrlState } from "@/hooks/use-url-state";
import { humanize } from "@/lib/format";

import { AdForm } from "./ad-form";

const ANY = "any";
const COLUMNS = 6;

export function AdsView() {
  const url = useUrlState();
  const page = url.getNumber("page", 1);
  const placement = url.get("placement");
  const { data, error, isPending } = useAds({ page, page_size: 20, placement });
  const { data: meta } = useMeta();
  const remove = useDeleteAd();

  return (
    <>
      <PageHeader
        title="Advertisements"
        description="Banners and promotions shown in the app."
        actions={
          <Can permission="ads.manage">
            <FormDialog
              trigger={
                <Button>
                  <Plus /> New ad
                </Button>
              }
              title="New advertisement"
              className="sm:max-w-xl"
            >
              {(close) => <AdForm onDone={close} />}
            </FormDialog>
          </Can>
        }
      />

      <Select value={placement ?? ANY} onValueChange={(v) => url.set({ placement: v === ANY ? undefined : v })}>
        <SelectTrigger className="w-52" aria-label="Placement">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ANY}>Every placement</SelectItem>
          {meta?.ad_placements.map((p) => (
            <SelectItem key={p} value={p}>
              {humanize(p)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {error && <ErrorState error={error} />}

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Image</TableHead>
              <TableHead>Placement</TableHead>
              <TableHead>Source</TableHead>
              <TableHead>Link</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? (
              <TableSkeleton columns={COLUMNS} />
            ) : data?.items.length === 0 ? (
              <TableEmpty columns={COLUMNS} title="No advertisements" />
            ) : (
              data?.items.map((ad) => (
                <TableRow key={ad.id}>
                  <TableCell>
                    {ad.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element -- storage or external URL
                      <img src={ad.image_url} alt="" className="h-12 w-20 rounded border object-cover" />
                    ) : (
                      <span className="text-muted-foreground text-xs">No image</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {humanize(ad.placement)}
                    <div className="text-muted-foreground text-xs">Order {ad.sort_order}</div>
                  </TableCell>
                  <TableCell>
                    {humanize(ad.source)}
                    {ad.sponsor && <div className="text-muted-foreground text-xs">{ad.sponsor}</div>}
                  </TableCell>
                  <TableCell className="max-w-48 truncate">
                    {ad.link ? (
                      <a href={ad.link} target="_blank" rel="noreferrer" className="underline">
                        {ad.link}
                      </a>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell>
                    <ToneBadge tone={ad.is_active ? "green" : "gray"}>{ad.is_active ? "Live" : "Hidden"}</ToneBadge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Can permission="ads.manage">
                      <FormDialog
                        trigger={
                          <Button variant="ghost" size="icon" aria-label="Edit ad">
                            <Pencil />
                          </Button>
                        }
                        title="Edit advertisement"
                        className="sm:max-w-xl"
                      >
                        {(close) => <AdForm ad={ad} onDone={close} />}
                      </FormDialog>
                      <ConfirmDialog
                        trigger={
                          <Button variant="ghost" size="icon" aria-label="Delete ad">
                            <Trash2 />
                          </Button>
                        }
                        title="Delete this advertisement?"
                        description="It stops showing in the app and its uploaded image is deleted."
                        confirmLabel="Delete"
                        destructive
                        onConfirm={() => remove.mutateAsync(ad.id)}
                      />
                    </Can>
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
