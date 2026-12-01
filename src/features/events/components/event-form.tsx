"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ImageUp, TriangleAlert, X } from "lucide-react";
import { useRef, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { SafeImage } from "@/components/shared/safe-image";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { useSaveEvent } from "@/features/events/api";
import { normalizeHex, textOn, themeWarnings } from "@/features/events/colors";
import { errorMessage, uploadFile } from "@/lib/api/client";
import type { Media, SwipeeEvent } from "@/lib/api/types";
import { toLocalInput } from "@/lib/format";

const VISIBILITY = [
  {
    value: "public",
    title: "Public",
    description: "Listed in the app for everyone. People request to join; organizers approve.",
  },
  {
    value: "private",
    title: "Private",
    description: "Only through organizers' invitations and the event's share link (which also needs approval).",
  },
] as const;

const color = z
  .string()
  .refine((v) => !!normalizeHex(v), "A color like #E11D48")
  .transform((v) => normalizeHex(v)!);

const schema = z
  .object({
    title: z.string().trim().min(1, "Give the event a title").max(120),
    description: z.string().trim().max(4000),
    location: z.string().trim().max(300),
    city: z.string().trim().max(60),
    starts_at: z.string().min(1, "When does it start?"),
    ends_at: z.string().min(1, "When does it end?"),
    quota: z.coerce.number<number>().int().min(1, "At least 1").max(100000),
    max_quota: z.coerce.number<number>().int().min(1).max(100000),
    primary_color: color,
    secondary_color: color,
    visibility: z.enum(["public", "private"]),
    cover_media_id: z.string().nullable(),
  })
  .refine((v) => new Date(v.ends_at) > new Date(v.starts_at), {
    message: "It must end after it starts",
    path: ["ends_at"],
  })
  .refine((v) => v.max_quota >= v.quota, {
    message: "The maximum must be at least the quota",
    path: ["max_quota"],
  });
type Input = z.input<typeof schema>;
type Values = z.output<typeof schema>;

const ACCEPT = "image/png,image/jpeg,image/webp";

/** How the event looks in the app with these colors. */
function ThemePreview({
  title,
  primary,
  secondary,
  cover,
}: {
  title: string;
  primary: string;
  secondary: string;
  cover?: string;
}) {
  const p = normalizeHex(primary) ?? "#E11D48";
  const s = normalizeHex(secondary) ?? "#FDF2F8";
  return (
    <div
      className="overflow-hidden rounded-lg border"
      style={{ background: s, color: textOn(s) }}
      aria-label="Theme preview"
    >
      <div className="flex items-center gap-3 p-3" style={{ background: p, color: textOn(p) }}>
        {cover ? <SafeImage src={cover} alt="" className="size-10 rounded object-cover" /> : null}
        <span className="truncate font-semibold">{title || "Event title"}</span>
      </div>
      <div className="flex items-center justify-between gap-2 p-3 text-sm">
        <span>Participants · Match · Chat</span>
        <span className="rounded-full px-3 py-1 text-xs font-semibold" style={{ background: p, color: textOn(p) }}>
          Like
        </span>
      </div>
    </div>
  );
}

export function EventForm({ event, onDone }: { event?: SwipeeEvent; onDone: () => void }) {
  const save = useSaveEvent();
  const fileInput = useRef<HTMLInputElement>(null);
  const [cover, setCover] = useState<string | undefined>(event?.cover?.url);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string>();

  const form = useForm<Input, unknown, Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: event?.title ?? "",
      description: event?.description ?? "",
      location: event?.location ?? "",
      city: event?.city ?? "",
      starts_at: toLocalInput(event?.starts_at),
      ends_at: toLocalInput(event?.ends_at),
      quota: event?.quota ?? 50,
      max_quota: event?.max_quota ?? 100,
      primary_color: event?.primary_color ?? "#E11D48",
      secondary_color: event?.secondary_color ?? "#FDF2F8",
      visibility: event?.visibility ?? "private",
      cover_media_id: event?.cover?.id ?? null,
    },
  });
  const { errors, isSubmitting } = form.formState;
  const [title, primary, secondary] = useWatch({
    control: form.control,
    name: ["title", "primary_color", "secondary_color"],
  });
  const warnings = themeWarnings(primary, secondary);

  async function onFile(file?: File) {
    if (!file) return;
    setUploadError(undefined);
    setUploading(true);
    try {
      const media = await uploadFile<Media>(file, "event_cover");
      form.setValue("cover_media_id", media.id);
      setCover(media.url);
    } catch (error) {
      setUploadError(errorMessage(error));
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  const colorField = (name: "primary_color" | "secondary_color", label: string) => (
    <Field data-invalid={!!errors[name]}>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={`${label} picker`}
          className="h-9 w-10 cursor-pointer rounded border"
          value={normalizeHex(name === "primary_color" ? primary : secondary) ?? "#000000"}
          onChange={(e) => form.setValue(name, e.target.value.toUpperCase(), { shouldValidate: true })}
        />
        <Input id={name} className="font-mono" aria-invalid={!!errors[name]} {...form.register(name)} />
      </div>
      <FieldError errors={[errors[name]]} />
    </Field>
  );

  return (
    <form
      onSubmit={form.handleSubmit(async (v) =>
        save
          .mutateAsync({
            id: event?.id,
            ...v,
            starts_at: new Date(v.starts_at).toISOString(),
            ends_at: new Date(v.ends_at).toISOString(),
          })
          .then(onDone)
          .catch(() => undefined),
      )}
    >
      <FieldGroup>
        <Field data-invalid={!!errors.title}>
          <FieldLabel htmlFor="title">Title</FieldLabel>
          <Input id="title" aria-invalid={!!errors.title} {...form.register("title")} />
          <FieldError errors={[errors.title]} />
        </Field>
        <Field>
          <FieldLabel htmlFor="description">Description</FieldLabel>
          <Textarea id="description" rows={3} {...form.register("description")} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
          <Field>
            <FieldLabel htmlFor="location">Location</FieldLabel>
            <Input id="location" placeholder="Venue and address" {...form.register("location")} />
          </Field>
          <Field>
            <FieldLabel htmlFor="city">City</FieldLabel>
            <Input id="city" placeholder="Jakarta" {...form.register("city")} />
            <FieldDescription>People filter events by city in the app.</FieldDescription>
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={!!errors.starts_at}>
            <FieldLabel htmlFor="starts_at">Starts</FieldLabel>
            <Input
              id="starts_at"
              type="datetime-local"
              aria-invalid={!!errors.starts_at}
              {...form.register("starts_at")}
            />
            <FieldError errors={[errors.starts_at]} />
          </Field>
          <Field data-invalid={!!errors.ends_at}>
            <FieldLabel htmlFor="ends_at">Ends</FieldLabel>
            <Input id="ends_at" type="datetime-local" aria-invalid={!!errors.ends_at} {...form.register("ends_at")} />
            <FieldError errors={[errors.ends_at]} />
          </Field>
        </div>
        <FieldDescription className="-mt-2">
          Announced times only: organizers start and end the event themselves.
        </FieldDescription>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={!!errors.quota}>
            <FieldLabel htmlFor="quota">Quota</FieldLabel>
            <Input id="quota" type="number" min={1} aria-invalid={!!errors.quota} {...form.register("quota")} />
            <FieldError errors={[errors.quota]} />
          </Field>
          <Field data-invalid={!!errors.max_quota}>
            <FieldLabel htmlFor="max_quota">Maximum quota</FieldLabel>
            <Input
              id="max_quota"
              type="number"
              min={1}
              aria-invalid={!!errors.max_quota}
              {...form.register("max_quota")}
            />
            <FieldDescription>Organizers can raise the quota up to this.</FieldDescription>
            <FieldError errors={[errors.max_quota]} />
          </Field>
        </div>

        <FieldSet>
          <FieldLegend variant="label">Who can find it</FieldLegend>
          <Controller
            control={form.control}
            name="visibility"
            render={({ field }) => (
              <RadioGroup value={field.value} onValueChange={field.onChange} className="sm:grid-cols-2">
                {VISIBILITY.map((v) => (
                  <FieldLabel key={v.value} htmlFor={`visibility-${v.value}`}>
                    <Field orientation="horizontal">
                      <RadioGroupItem value={v.value} id={`visibility-${v.value}`} />
                      <FieldContent>
                        <FieldTitle>{v.title}</FieldTitle>
                        <FieldDescription>{v.description}</FieldDescription>
                      </FieldContent>
                    </Field>
                  </FieldLabel>
                ))}
              </RadioGroup>
            )}
          />
        </FieldSet>

        <Field>
          <FieldLabel>Cover</FieldLabel>
          {cover && (
            <div className="relative w-fit">
              <SafeImage src={cover} alt="" className="max-h-36 rounded-lg border object-contain" />
              <Button
                type="button"
                size="icon"
                variant="secondary"
                className="absolute top-1 right-1 size-7"
                aria-label="Remove cover"
                onClick={() => {
                  form.setValue("cover_media_id", null);
                  setCover(undefined);
                }}
              >
                <X />
              </Button>
            </div>
          )}
          <input ref={fileInput} type="file" accept={ACCEPT} hidden onChange={(e) => onFile(e.target.files?.[0])} />
          <Button
            type="button"
            variant="outline"
            className="w-fit"
            onClick={() => fileInput.current?.click()}
            disabled={uploading}
          >
            <ImageUp /> {uploading ? "Uploading…" : cover ? "Replace cover" : "Upload cover"}
          </Button>
          <FieldDescription>PNG, JPEG or WebP up to 5 MB.</FieldDescription>
          {uploadError && <p className="text-destructive text-sm">{uploadError}</p>}
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          {colorField("primary_color", "Primary color")}
          {colorField("secondary_color", "Secondary color")}
        </div>
        <ThemePreview title={title} primary={primary} secondary={secondary} cover={cover} />
        {warnings.length > 0 && (
          <ul className="space-y-1 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm" role="alert">
            {warnings.map((w) => (
              <li key={w} className="flex gap-2">
                <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" /> {w}
              </li>
            ))}
          </ul>
        )}

        <DialogFooter>
          <Button type="submit" disabled={isSubmitting || uploading}>
            {isSubmitting ? "Saving…" : event ? "Save" : "Create draft"}
          </Button>
        </DialogFooter>
      </FieldGroup>
    </form>
  );
}
