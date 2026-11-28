"use client";

import { ImagePlus, ImageUp, LoaderCircle, Trash2 } from "lucide-react";
import { useRef } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { SafeImage } from "@/components/shared/safe-image";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { usePermission } from "@/features/auth/api";
import { useSetPaymentMethodIcon } from "@/features/payments/api";
import { groupOne } from "@/features/payments/format";
import type { PaymentMethod } from "@/lib/api/types";

const ACCEPT = ["image/png", "image/jpeg", "image/webp"];
const MAX_BYTES = 1024 * 1024;

/** Why the API would refuse `file` as an icon, or undefined when it takes it. */
export function iconProblem(file: File): string | undefined {
  if (!ACCEPT.includes(file.type) || file.size > MAX_BYTES)
    return "Only PNG, JPEG or WebP files up to 1 MB are allowed.";
}

const box = "size-9 shrink-0 rounded-md border";

/**
 * A method's icon. Admins with payments.manage click it to upload one, or to
 * replace or remove the one there; without one the app shows its group's icon.
 */
function MethodIcon({
  method,
  setIcon,
}: {
  method: PaymentMethod;
  setIcon: ReturnType<typeof useSetPaymentMethodIcon>;
}) {
  const canManage = usePermission("payments.manage");
  const input = useRef<HTMLInputElement>(null);

  const image = method.icon_url ? (
    <SafeImage src={method.icon_url} alt="" className="size-full rounded-[inherit] object-contain" />
  ) : (
    <ImagePlus className="text-muted-foreground size-4" />
  );

  if (setIcon.isPending) {
    return (
      <span className={`${box} bg-muted flex items-center justify-center`} role="status" aria-label="Saving icon">
        <LoaderCircle className="text-muted-foreground size-4 animate-spin" />
      </span>
    );
  }
  if (!canManage) {
    return (
      <span
        className={`${box} flex items-center justify-center overflow-hidden ${method.icon_url ? "" : "border-dashed"}`}
      >
        {method.icon_url ? image : null}
      </span>
    );
  }

  function onFile(file?: File) {
    if (input.current) input.current.value = "";
    if (!file) return;
    const problem = iconProblem(file);
    if (problem) {
      toast.error("The icon was not saved", { description: problem });
      return;
    }
    setIcon.mutate({ method, file });
  }

  const picker = (
    <input
      ref={input}
      type="file"
      accept={ACCEPT.join(",")}
      hidden
      aria-label={`Icon file for ${method.name}`}
      onChange={(e) => onFile(e.target.files?.[0])}
    />
  );

  if (!method.icon_url) {
    return (
      <>
        {picker}
        <Button
          type="button"
          variant="outline"
          className={`${box} border-dashed p-0`}
          aria-label={`Upload an icon for ${method.name}`}
          onClick={() => input.current?.click()}
        >
          {image}
        </Button>
      </>
    );
  }

  return (
    <>
      {picker}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            className={`${box} overflow-hidden p-0`}
            aria-label={`Icon of ${method.name}: replace or remove`}
          >
            {image}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-44">
          <DropdownMenuItem onSelect={() => input.current?.click()}>
            <ImageUp /> Replace icon…
          </DropdownMenuItem>
          <ConfirmDialog
            trigger={
              <DropdownMenuItem variant="destructive" onSelect={(e) => e.preventDefault()}>
                <Trash2 /> Remove icon
              </DropdownMenuItem>
            }
            title={`Remove the ${method.name} icon?`}
            description={`The app shows the ${groupOne(method.group)} icon instead.`}
            confirmLabel="Remove"
            destructive
            onConfirm={() => setIcon.mutateAsync({ method, file: null })}
          />
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}

/** The method column: its icon, name and code. */
export function MethodCell({ method }: { method: PaymentMethod }) {
  const setIcon = useSetPaymentMethodIcon();
  return (
    <div className="flex items-center gap-3">
      <MethodIcon method={method} setIcon={setIcon} />
      <div className="flex min-w-0 flex-col">
        <span className="font-medium">{method.name}</span>
        <span className="text-muted-foreground font-mono text-xs">
          {setIcon.isPending ? (
            <span className="font-sans">{setIcon.variables.file ? "Uploading icon…" : "Removing icon…"}</span>
          ) : (
            method.code
          )}
        </span>
      </div>
    </div>
  );
}
