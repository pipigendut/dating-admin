"use client";

import { ShieldCheck } from "lucide-react";
import { useState } from "react";

import { FormDialog } from "@/components/shared/form-dialog";
import { ErrorState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { useRegenerateRecoveryCodes, useTwoFactorStatus } from "@/features/auth/api";
import { errorMessage } from "@/lib/api/client";
import { formatDate } from "@/lib/format";

import { CodeInput } from "./code-input";
import { RecoveryCodes } from "./recovery-codes";

/** Few enough recovery codes left to suggest making new ones. */
const LOW_CODES = 3;

export function TwoFactorCard() {
  const { data, error, isPending } = useTwoFactorStatus();

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShieldCheck className="size-5" /> Two-factor authentication
        </CardTitle>
        <CardDescription>
          Required for every admin. Sign-in asks for a code from your authenticator app.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {error ? (
          <ErrorState error={error} />
        ) : isPending ? (
          <Skeleton className="h-12 w-full" />
        ) : (
          <>
            <p>
              <Badge variant="secondary">On</Badge>
              {data.enabled_at && <span className="text-muted-foreground"> since {formatDate(data.enabled_at)}</span>}
            </p>
            <p>
              Recovery codes left: <strong>{data.recovery_codes_left}</strong>
              {data.recovery_codes_left <= LOW_CODES && (
                <span className="text-destructive"> — make new ones before you run out.</span>
              )}
            </p>
            <FormDialog
              title="New recovery codes"
              description="Your current codes stop working. Enter a code from your authenticator app to continue."
              trigger={<Button variant="outline">New recovery codes</Button>}
            >
              {() => <RegenerateCodes />}
            </FormDialog>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function RegenerateCodes() {
  const regenerate = useRegenerateRecoveryCodes();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();

  if (regenerate.data) {
    return (
      <div className="space-y-2">
        <p className="text-muted-foreground text-sm">Save these now; they are shown only once.</p>
        <RecoveryCodes codes={regenerate.data.recovery_codes} />
      </div>
    );
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!code.trim()) return setError("Enter the 6-digit code");
    setError(undefined);
    try {
      await regenerate.mutateAsync(code.trim());
    } catch (e) {
      setCode("");
      setError(errorMessage(e));
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      <FieldGroup>
        <Field data-invalid={!!error}>
          <FieldLabel htmlFor="regen-code">Code from your authenticator app</FieldLabel>
          <CodeInput id="regen-code" autoFocus value={code} onChange={(e) => setCode(e.target.value)} />
          {error && (
            <p role="alert" className="text-destructive text-sm">
              {error}
            </p>
          )}
        </Field>
        <Button type="submit" disabled={regenerate.isPending}>
          {regenerate.isPending ? "Checking…" : "Make new codes"}
        </Button>
      </FieldGroup>
    </form>
  );
}
