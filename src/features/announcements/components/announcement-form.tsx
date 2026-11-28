"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ImageUp, X } from "lucide-react";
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
  FieldSeparator,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { type AnnouncementInput, useSaveAnnouncement } from "@/features/announcements/api";
import {
  EVENT_TARGET,
  EVENT_TARGET_PREFIX,
  appTargetLabel,
  audienceLabel,
  frequencyLabel,
} from "@/features/announcements/format";
import { useMeta } from "@/features/auth/api";
import { useEvents } from "@/features/events/api";
import { errorMessage, uploadFile } from "@/lib/api/client";
import type { Announcement, Media } from "@/lib/api/types";
import { formatDate, toLocalInput } from "@/lib/format";

/** Length in characters as the backend counts them (code points, not UTF-16 units). */
const chars = (s: string) => [...s].length;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isHttpsUrl(s: string): boolean {
  try {
    const url = new URL(s);
    return url.protocol === "https:" && !!url.host;
  } catch {
    return false;
  }
}

const schema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Give the announcement a title")
      .refine((s) => chars(s) <= 80, "At most 80 characters"),
    body: z
      .string()
      .trim()
      .refine((s) => chars(s) <= 500, "At most 500 characters"),
    media_id: z.string().nullable(),
    cta: z.enum(["none", "app", "web"]),
    cta_label: z.string().trim(),
    app_target: z.string(),
    event_id: z.string().trim(),
    web_url: z.string().trim(),
    starts_at: z.string(),
    ends_at: z.string(),
    frequency: z.enum(["once", "daily", "every_open"]),
    audience: z.enum(["all", "free", "premium", "new_users"]),
    priority: z
      .string()
      .trim()
      .regex(/^-?\d+$/, "A whole number"),
    is_active: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.starts_at && v.ends_at && new Date(v.ends_at) <= new Date(v.starts_at))
      ctx.addIssue({ code: "custom", path: ["ends_at"], message: "It must end after it starts" });
    if (v.cta === "none") return;
    if (!v.cta_label) ctx.addIssue({ code: "custom", path: ["cta_label"], message: "Give the button a label" });
    else if (chars(v.cta_label) > 30)
      ctx.addIssue({ code: "custom", path: ["cta_label"], message: "At most 30 characters" });
    if (v.cta === "app" && !v.app_target)
      ctx.addIssue({ code: "custom", path: ["app_target"], message: "Pick a screen" });
    if (v.cta === "app" && v.app_target === EVENT_TARGET && !UUID.test(v.event_id))
      ctx.addIssue({ code: "custom", path: ["event_id"], message: "Pick an event or paste its ID" });
    if (v.cta === "web" && !(isHttpsUrl(v.web_url) && v.web_url.length <= 2000))
      ctx.addIssue({ code: "custom", path: ["web_url"], message: "Enter a link starting with https://" });
  });
type Input = z.input<typeof schema>;
type Values = z.output<typeof schema>;

function ctaTarget(v: Values): string {
  switch (v.cta) {
    case "none":
      return "";
    case "web":
      return v.web_url;
    case "app":
      // The backend accepts only the lowercase form of the ID.
      return v.app_target === EVENT_TARGET ? EVENT_TARGET_PREFIX + v.event_id.toLowerCase() : v.app_target;
  }
}

/** The request body for the form's values. */
export function toBody(v: Values): AnnouncementInput {
  return {
    title: v.title,
    body: v.body,
    media_id: v.media_id,
    cta_label: v.cta === "none" ? "" : v.cta_label,
    cta_target: ctaTarget(v),
    starts_at: v.starts_at ? new Date(v.starts_at).toISOString() : null,
    ends_at: v.ends_at ? new Date(v.ends_at).toISOString() : null,
    frequency: v.frequency,
    audience: v.audience,
    priority: Number(v.priority),
    is_active: v.is_active,
  };
}

/** The form fields for a saved button. */
function ctaFields(target: string | null): Pick<Input, "cta" | "app_target" | "event_id" | "web_url"> {
  const none = { app_target: "", event_id: "", web_url: "" };
  if (!target) return { cta: "none", ...none };
  if (target.startsWith(EVENT_TARGET_PREFIX))
    return { ...none, cta: "app", app_target: EVENT_TARGET, event_id: target.slice(EVENT_TARGET_PREFIX.length) };
  if (target.startsWith("app://")) return { ...none, cta: "app", app_target: target };
  return { ...none, cta: "web", web_url: target };
}

const CTA_KINDS: { value: Input["cta"]; title: string; description: string }[] = [
  { value: "none", title: "No button", description: "Only a close button." },
  { value: "app", title: "Screen in the app", description: "Opens a page of the app." },
  { value: "web", title: "Web link", description: "Opens an https link." },
];

const ACCEPT = "image/png,image/jpeg,image/webp,image/gif";

/** Roughly how the popup looks in the app. */
function PopupPreview({ image, title, body, label }: { image?: string; title: string; body: string; label?: string }) {
  return (
    <div className="bg-muted/50 flex justify-center rounded-lg border p-4" aria-label="Popup preview">
      <div className="bg-background w-64 overflow-hidden rounded-2xl border shadow-sm">
        {image && <SafeImage src={image} alt="" className="aspect-video w-full object-cover" />}
        <div className="space-y-2 p-4 text-center">
          <p className="font-semibold break-words">{title || "Title"}</p>
          {body && <p className="text-muted-foreground text-sm break-words whitespace-pre-line">{body}</p>}
          <div className="flex flex-col gap-1.5 pt-1">
            {label && (
              <span className="bg-primary text-primary-foreground rounded-full px-3 py-1.5 text-sm font-medium">
                {label}
              </span>
            )}
            <span className="text-muted-foreground text-xs">Close</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Recent events to pick from; any other one can be pasted by ID. */
function EventPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { data } = useEvents({ page: 1, page_size: 100 });
  const events = data?.items ?? [];
  const picked = events.some((e) => e.id === value) ? value : "";
  return (
    <Select value={picked} onValueChange={onChange}>
      <SelectTrigger className="w-full" aria-label="Event">
        <SelectValue placeholder="Pick an event" />
      </SelectTrigger>
      <SelectContent>
        {events.map((e) => (
          <SelectItem key={e.id} value={e.id}>
            {e.title} · {formatDate(e.starts_at)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function AnnouncementForm({ announcement, onDone }: { announcement?: Announcement; onDone: () => void }) {
  const save = useSaveAnnouncement();
  const { data: meta } = useMeta();
  const fileInput = useRef<HTMLInputElement>(null);
  const [image, setImage] = useState<string | undefined>(announcement?.image_url ?? undefined);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string>();

  const form = useForm<Input, unknown, Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: announcement?.title ?? "",
      body: announcement?.body ?? "",
      media_id: announcement?.media?.id ?? null,
      cta_label: announcement?.cta_label ?? "",
      ...ctaFields(announcement?.cta_target ?? null),
      starts_at: toLocalInput(announcement?.starts_at),
      ends_at: toLocalInput(announcement?.ends_at),
      frequency: announcement?.frequency ?? "once",
      audience: announcement?.audience ?? "all",
      priority: String(announcement?.priority ?? 0),
      is_active: announcement?.is_active ?? true,
    },
  });
  const { errors, isSubmitting } = form.formState;
  const [title, body, cta, label, appTarget] = useWatch({
    control: form.control,
    name: ["title", "body", "cta", "cta_label", "app_target"],
  });

  async function onFile(file?: File) {
    if (!file) return;
    setUploadError(undefined);
    setUploading(true);
    try {
      const media = await uploadFile<Media>(file, "announcement_image");
      form.setValue("media_id", media.id);
      setImage(media.url);
    } catch (error) {
      setUploadError(errorMessage(error));
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  const onSubmit = form.handleSubmit(async (values) => {
    await save
      .mutateAsync({ id: announcement?.id, ...toBody(values) })
      .then(onDone)
      .catch(() => undefined);
  });

  return (
    <form noValidate onSubmit={onSubmit}>
      <FieldGroup>
        <Field data-invalid={!!errors.title}>
          <FieldLabel htmlFor="title">Title</FieldLabel>
          <Input id="title" maxLength={80} aria-invalid={!!errors.title} {...form.register("title")} />
          <FieldError errors={[errors.title]} />
        </Field>
        <Field data-invalid={!!errors.body}>
          <FieldLabel htmlFor="body">Text</FieldLabel>
          <Textarea id="body" rows={3} maxLength={500} aria-invalid={!!errors.body} {...form.register("body")} />
          <FieldError errors={[errors.body]} />
        </Field>

        <Field>
          <FieldLabel>Image</FieldLabel>
          {image && (
            <div className="relative w-fit">
              <SafeImage src={image} alt="" className="max-h-36 rounded-lg border object-contain" />
              <Button
                type="button"
                size="icon"
                variant="secondary"
                className="absolute top-1 right-1 size-7"
                aria-label="Remove image"
                onClick={() => {
                  form.setValue("media_id", null);
                  setImage(undefined);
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
            <ImageUp /> {uploading ? "Uploading…" : image ? "Replace image" : "Upload image"}
          </Button>
          <FieldDescription>Optional. PNG, JPEG, WebP or GIF up to 5 MB.</FieldDescription>
          {uploadError && <p className="text-destructive text-sm">{uploadError}</p>}
        </Field>

        <FieldSeparator />

        <FieldSet>
          <FieldLegend variant="label">Button</FieldLegend>
          <Controller
            control={form.control}
            name="cta"
            render={({ field }) => (
              <RadioGroup value={field.value} onValueChange={field.onChange} className="sm:grid-cols-3">
                {CTA_KINDS.map((k) => (
                  <FieldLabel key={k.value} htmlFor={`cta-${k.value}`}>
                    <Field orientation="horizontal">
                      <RadioGroupItem value={k.value} id={`cta-${k.value}`} />
                      <FieldContent>
                        <FieldTitle>{k.title}</FieldTitle>
                        <FieldDescription>{k.description}</FieldDescription>
                      </FieldContent>
                    </Field>
                  </FieldLabel>
                ))}
              </RadioGroup>
            )}
          />
        </FieldSet>

        {cta === "app" && (
          <Field data-invalid={!!errors.app_target}>
            <FieldLabel>Screen</FieldLabel>
            <Controller
              control={form.control}
              name="app_target"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger className="w-full" aria-label="Screen" aria-invalid={!!errors.app_target}>
                    <SelectValue placeholder="Pick a screen" />
                  </SelectTrigger>
                  <SelectContent>
                    {meta?.announcement_app_targets.map((t) => (
                      <SelectItem key={t} value={t}>
                        {appTargetLabel(t)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            <FieldError errors={[errors.app_target]} />
          </Field>
        )}
        {cta === "app" && appTarget === EVENT_TARGET && (
          <Field data-invalid={!!errors.event_id}>
            <FieldLabel htmlFor="event_id">Event ID</FieldLabel>
            <Controller
              control={form.control}
              name="event_id"
              render={({ field }) => (
                <>
                  <EventPicker value={field.value} onChange={field.onChange} />
                  <Input
                    id="event_id"
                    placeholder="…or paste the event's ID"
                    className="font-mono"
                    aria-invalid={!!errors.event_id}
                    {...field}
                  />
                </>
              )}
            />
            <FieldError errors={[errors.event_id]} />
          </Field>
        )}
        {cta === "web" && (
          <Field data-invalid={!!errors.web_url}>
            <FieldLabel htmlFor="web_url">Link</FieldLabel>
            <Input id="web_url" placeholder="https://" aria-invalid={!!errors.web_url} {...form.register("web_url")} />
            <FieldError errors={[errors.web_url]} />
          </Field>
        )}
        {cta !== "none" && (
          <Field data-invalid={!!errors.cta_label}>
            <FieldLabel htmlFor="cta_label">Button label</FieldLabel>
            <Input
              id="cta_label"
              maxLength={30}
              placeholder="See events"
              aria-invalid={!!errors.cta_label}
              {...form.register("cta_label")}
            />
            <FieldError errors={[errors.cta_label]} />
          </Field>
        )}

        <PopupPreview image={image} title={title} body={body} label={cta === "none" ? undefined : label} />

        <FieldSeparator />

        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="starts_at">Starts</FieldLabel>
            <Input id="starts_at" type="datetime-local" {...form.register("starts_at")} />
          </Field>
          <Field data-invalid={!!errors.ends_at}>
            <FieldLabel htmlFor="ends_at">Ends</FieldLabel>
            <Input id="ends_at" type="datetime-local" aria-invalid={!!errors.ends_at} {...form.register("ends_at")} />
            <FieldError errors={[errors.ends_at]} />
          </Field>
        </div>
        <FieldDescription className="-mt-3">Leave empty to start now and never end.</FieldDescription>

        <div className="grid gap-4 sm:grid-cols-[1fr_1fr_7rem]">
          <Field>
            <FieldLabel>Audience</FieldLabel>
            <Controller
              control={form.control}
              name="audience"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger className="w-full" aria-label="Audience">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(meta?.announcement_audiences ?? [field.value]).map((a) => (
                      <SelectItem key={a} value={a}>
                        {audienceLabel(a)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
          <Field>
            <FieldLabel>Shown</FieldLabel>
            <Controller
              control={form.control}
              name="frequency"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger className="w-full" aria-label="Shown">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(meta?.announcement_frequencies ?? [field.value]).map((f) => (
                      <SelectItem key={f} value={f}>
                        {frequencyLabel(f)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
          <Field data-invalid={!!errors.priority}>
            <FieldLabel htmlFor="priority">Priority</FieldLabel>
            <Input id="priority" type="number" aria-invalid={!!errors.priority} {...form.register("priority")} />
            <FieldError errors={[errors.priority]} />
          </Field>
        </div>
        <FieldDescription className="-mt-3">When several are due, the highest priority shows first.</FieldDescription>

        <Field orientation="horizontal">
          <Controller
            control={form.control}
            name="is_active"
            render={({ field }) => <Switch id="is_active" checked={field.value} onCheckedChange={field.onChange} />}
          />
          <FieldContent>
            <FieldLabel htmlFor="is_active">Active</FieldLabel>
            <FieldDescription>Paused announcements are not shown.</FieldDescription>
          </FieldContent>
        </Field>

        <DialogFooter>
          <Button type="submit" disabled={isSubmitting || uploading}>
            {isSubmitting ? "Saving…" : announcement ? "Save" : "Create announcement"}
          </Button>
        </DialogFooter>
      </FieldGroup>
    </form>
  );
}
