"use client";

import { Eye } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

/**
 * How a page config looks, roughly as the website shows it. A sandboxed frame:
 * the HTML cannot run scripts or reach the dashboard. The server removes what
 * it does not allow when the page is saved.
 */
export function PagePreview({ html, title }: { html: string; title: string }) {
  const doc = `<!doctype html><meta charset="utf-8"><style>
    body { font: 16px/1.6 system-ui, sans-serif; margin: 24px; color: #17181c; }
    a { color: #dc2626; } img { max-width: 100%; }
  </style>${html}`;
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          <Eye /> Preview
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>Unsaved changes included. Scripts and styles are removed when it is saved.</DialogDescription>
        </DialogHeader>
        <iframe title={`Preview of ${title}`} sandbox="" srcDoc={doc} className="h-[60vh] w-full rounded-md border bg-white" />
      </DialogContent>
    </Dialog>
  );
}
