"use client";

import { ImageOff } from "lucide-react";
import { useState, type ImgHTMLAttributes } from "react";

import { cn } from "@/lib/utils";

/**
 * An <img> that shows a placeholder instead of the browser's broken-image icon
 * when the file cannot be loaded (an expired signed URL, a deleted file, an
 * external link that went away).
 *
 * Storage URLs are signed or external, so next/image's optimiser is not used.
 */
export function SafeImage({ className, alt = "", ...props }: ImgHTMLAttributes<HTMLImageElement>) {
  const [failedSrc, setFailedSrc] = useState<unknown>();

  if (!props.src || failedSrc === props.src) {
    return (
      <div
        className={cn("bg-muted text-muted-foreground flex items-center justify-center", className)}
        role="img"
        aria-label={alt || "Image unavailable"}
      >
        <ImageOff className="size-5" />
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element -- see above
  return <img {...props} alt={alt} className={className} onError={() => setFailedSrc(props.src)} />;
}
