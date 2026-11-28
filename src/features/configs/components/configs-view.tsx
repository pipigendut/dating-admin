"use client";

import { RefreshCw, RotateCcw, Save } from "lucide-react";
import { useState } from "react";

import { Can } from "@/components/shared/can";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { ErrorState, TableSkeleton } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { usePermission } from "@/features/auth/api";
import {
  EMAIL_PROVIDER_KEYS,
  NO_EMAIL_FALLBACK,
  RATE_LIMITS_KEY,
  useConfigs,
  useReloadConfigs,
  useResetConfigs,
  useUpdateConfig,
} from "@/features/configs/api";
import { PagePreview } from "@/features/configs/components/page-preview";
import { RateLimitsCard } from "@/features/configs/components/rate-limits";
import { TestEmailDialog } from "@/features/configs/components/test-email-dialog";
import type { ConfigEntry, JsonValue } from "@/lib/api/types";

/** An editor that fits the value: a choice, a switch, a number, a page of text or raw JSON. */
function ConfigRow({ entry, editable }: { entry: ConfigEntry; editable: boolean }) {
  const update = useUpdateConfig();
  const original = JSON.stringify(entry.value);
  const [draft, setDraft] = useState<JsonValue>(entry.value);
  const [jsonText, setJsonText] = useState(JSON.stringify(entry.value, null, 2));
  const [jsonError, setJsonError] = useState<string>();

  const isObject = typeof entry.value === "object" && entry.value !== null;
  const dirty = isObject ? jsonText !== JSON.stringify(entry.value, null, 2) : JSON.stringify(draft) !== original;

  function save() {
    let value = draft;
    if (isObject) {
      try {
        value = JSON.parse(jsonText) as JsonValue;
      } catch {
        setJsonError("Not valid JSON");
        return;
      }
    }
    update.mutate({ key: entry.key, value });
  }

  let editor: React.ReactNode;
  if (entry.kind === "html" || entry.kind === "text") {
    editor = (
      <Textarea
        className={`w-[32rem] max-w-full ${entry.kind === "html" ? "font-mono text-xs" : ""}`}
        rows={10}
        value={String(draft ?? "")}
        onChange={(e) => setDraft(e.target.value)}
        disabled={!editable}
        aria-label={entry.key}
      />
    );
  } else if (entry.options?.length) {
    editor = (
      <Select value={String(draft)} onValueChange={setDraft} disabled={!editable}>
        <SelectTrigger className="w-44" aria-label={entry.key}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {entry.options.map((o) => (
            <SelectItem key={o} value={o}>
              {o}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  } else if (typeof entry.value === "boolean") {
    editor = <Switch checked={draft === true} onCheckedChange={setDraft} disabled={!editable} aria-label={entry.key} />;
  } else if (typeof entry.value === "number") {
    editor = (
      <Input
        type="number"
        step="any"
        className="w-36"
        value={String(draft)}
        onChange={(e) => setDraft(e.target.value === "" ? 0 : Number(e.target.value))}
        disabled={!editable}
        aria-label={entry.key}
      />
    );
  } else if (isObject) {
    editor = (
      <div className="space-y-1">
        <Textarea
          className="font-mono text-xs"
          rows={3}
          value={jsonText}
          onChange={(e) => {
            setJsonText(e.target.value);
            setJsonError(undefined);
          }}
          disabled={!editable}
          aria-label={entry.key}
        />
        {jsonError && <p className="text-destructive text-xs">{jsonError}</p>}
      </div>
    );
  } else {
    editor = (
      <Input
        className="w-56"
        value={String(draft ?? "")}
        onChange={(e) => setDraft(e.target.value)}
        disabled={!editable}
        aria-label={entry.key}
      />
    );
  }

  return (
    <TableRow>
      <TableCell className="align-top">
        <code className="text-sm font-medium">{entry.key}</code>
        {entry.description && <p className="text-muted-foreground mt-1 max-w-md text-xs">{entry.description}</p>}
      </TableCell>
      <TableCell className="align-top">{editor}</TableCell>
      <TableCell className="text-right align-top">
        {editable && (
          <div className="flex flex-col items-end gap-2">
            <Button size="sm" onClick={save} disabled={!dirty || update.isPending}>
              <Save /> Save
            </Button>
            {entry.kind === "html" && <PagePreview html={String(draft ?? "")} title={entry.key} />}
            {EMAIL_PROVIDER_KEYS.includes(entry.key) && (
              <TestEmailDialog
                providers={entry.options?.filter((o) => o !== NO_EMAIL_FALLBACK) ?? []}
                provider={
                  entry.key === "email_fallback_provider" && entry.value !== NO_EMAIL_FALLBACK
                    ? String(entry.value)
                    : undefined
                }
              />
            )}
          </div>
        )}
      </TableCell>
    </TableRow>
  );
}

export function ConfigsView() {
  const { data, error, isPending } = useConfigs();
  const editable = usePermission("configs.manage");
  const reload = useReloadConfigs();
  const reset = useResetConfigs();

  return (
    <>
      <PageHeader
        title="App configs"
        description="Limits and switches the app reads at run time. Changes apply right away."
        actions={
          <Can permission="configs.manage">
            <Button variant="outline" onClick={() => reload.mutate(undefined)} disabled={reload.isPending}>
              <RefreshCw /> Reload
            </Button>
            <ConfirmDialog
              trigger={
                <Button variant="outline">
                  <RotateCcw /> Reset to defaults
                </Button>
              }
              title="Reset every config?"
              description="All values go back to the defaults shipped with the app, including any change made here."
              confirmLabel="Reset"
              destructive
              onConfirm={() => reset.mutateAsync(undefined)}
            />
          </Can>
        }
      />

      {error && <ErrorState error={error} />}

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Config</TableHead>
              <TableHead>Value</TableHead>
              <TableHead className="w-40" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? (
              <TableSkeleton columns={3} rows={8} />
            ) : (
              // Keyed by value so a saved or reloaded value resets the row's draft.
              // Rate limits have their own editor below.
              data
                ?.filter((entry) => entry.key !== RATE_LIMITS_KEY)
                .map((entry) => (
                  <ConfigRow key={`${entry.key}:${JSON.stringify(entry.value)}`} entry={entry} editable={editable} />
                ))
            )}
          </TableBody>
        </Table>
      </div>

      <RateLimitsCard editable={editable} />
    </>
  );
}
