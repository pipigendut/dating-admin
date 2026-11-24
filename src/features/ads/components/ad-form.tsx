"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ImageUp, X } from "lucide-react";
import { useRef, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useSaveAd } from "@/features/ads/api";
import { useMeta } from "@/features/auth/api";
import { errorMessage, uploadFile } from "@/lib/api/client";
import type { Ad, Media } from "@/lib/api/types";
import { humanize } from "@/lib/format";

const optionalUrl = z.union([z.literal(""), z.url("Enter a full URL, starting with https://")]);

const schema = z
  .object({
    source: z.string().min(1),
    placement: z.string().min(1),
    image_url: optionalUrl,
    media_id: z.string().nullable(),
    link: optionalUrl,
    sponsor: z.string().trim(),
    is_active: z.boolean(),
    sort_order: z.coerce.number<number>().int(),
  })
  .refine((v) => v.source === "admob" || v.media_id || v.image_url, {
    message: "Upload an image or give an image URL",
    path: ["image_url"],
  });
type Values = z.infer<typeof schema>;

const ACCEPT = "image/png,image/jpeg,image/webp,image/gif";

export function AdForm({ ad, onDone }: { ad?: Ad; onDone: () => void }) {
  const save = useSaveAd();
  const { data: meta } = useMeta();
  const fileInput = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | undefined>(ad?.image_url);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string>();

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      source: ad?.source ?? "internal",
      placement: ad?.placement ?? "carousel",
      image_url: ad?.media ? "" : (ad?.image_url ?? ""),
      media_id: ad?.media?.id ?? null,
      link: ad?.link ?? "",
      sponsor: ad?.sponsor ?? "",
      is_active: ad?.is_active ?? true,
      sort_order: ad?.sort_order ?? 0,
    },
  });
  const { errors, isSubmitting } = form.formState;
  const mediaId = useWatch({ control: form.control, name: "media_id" });

  async function onFile(file?: File) {
    if (!file) return;
    setUploadError(undefined);
    setUploading(true);
    try {
      const media = await uploadFile<Media>(file, "advertisement");
      form.setValue("media_id", media.id, { shouldValidate: true });
      form.setValue("image_url", "");
      setPreview(media.url);
    } catch (error) {
      setUploadError(errorMessage(error));
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  return (
    <form
      onSubmit={form.handleSubmit(async (v) =>
        save
          .mutateAsync({ id: ad?.id, ...v })
          .then(onDone)
          .catch(() => undefined),
      )}
    >
      <FieldGroup>
        <div className="grid grid-cols-2 gap-4">
          {(["source", "placement"] as const).map((name) => (
            <Field key={name}>
              <FieldLabel>{humanize(name)}</FieldLabel>
              <Controller
                control={form.control}
                name={name}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(name === "source" ? meta?.ad_sources : meta?.ad_placements)?.map((o) => (
                        <SelectItem key={o} value={o}>
                          {humanize(o)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>
          ))}
        </div>

        <Field data-invalid={!!errors.image_url}>
          <FieldLabel>Image</FieldLabel>
          {preview && (
            <div className="relative w-fit">
              {/* eslint-disable-next-line @next/next/no-img-element -- storage or external URL */}
              <img src={preview} alt="" className="max-h-40 rounded-lg border object-contain" />
              <Button
                type="button"
                size="icon"
                variant="secondary"
                className="absolute top-1 right-1 size-7"
                aria-label="Remove image"
                onClick={() => {
                  form.setValue("media_id", null);
                  form.setValue("image_url", "");
                  setPreview(undefined);
                }}
              >
                <X />
              </Button>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <input ref={fileInput} type="file" accept={ACCEPT} hidden onChange={(e) => onFile(e.target.files?.[0])} />
            <Button type="button" variant="outline" onClick={() => fileInput.current?.click()} disabled={uploading}>
              <ImageUp /> {uploading ? "Uploading…" : "Upload image"}
            </Button>
            {!mediaId && (
              <Input
                placeholder="…or an image URL"
                className="min-w-56 flex-1"
                aria-invalid={!!errors.image_url}
                {...form.register("image_url", { onChange: (e) => setPreview(e.target.value || undefined) })}
              />
            )}
          </div>
          <FieldDescription>PNG, JPEG, WebP or GIF up to 5 MB.</FieldDescription>
          {uploadError && <p className="text-destructive text-sm">{uploadError}</p>}
          <FieldError errors={[errors.image_url]} />
        </Field>

        <Field data-invalid={!!errors.link}>
          <FieldLabel htmlFor="ad-link">Link</FieldLabel>
          <Input id="ad-link" placeholder="https://" aria-invalid={!!errors.link} {...form.register("link")} />
          <FieldError errors={[errors.link]} />
        </Field>
        <div className="grid grid-cols-[1fr_8rem] gap-4">
          <Field>
            <FieldLabel htmlFor="ad-sponsor">Sponsor</FieldLabel>
            <Input id="ad-sponsor" {...form.register("sponsor")} />
          </Field>
          <Field>
            <FieldLabel htmlFor="ad-order">Order</FieldLabel>
            <Input id="ad-order" type="number" {...form.register("sort_order")} />
          </Field>
        </div>
        <Field orientation="horizontal">
          <Controller
            control={form.control}
            name="is_active"
            render={({ field }) => <Switch id="ad-active" checked={field.value} onCheckedChange={field.onChange} />}
          />
          <FieldLabel htmlFor="ad-active">Shown in the app</FieldLabel>
        </Field>
        <DialogFooter>
          <Button type="submit" disabled={isSubmitting || uploading}>
            {isSubmitting ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
      </FieldGroup>
    </form>
  );
}
