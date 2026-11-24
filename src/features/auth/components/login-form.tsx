"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AuthStepError,
  useActivateTwoFactor,
  useLogin,
  useTwoFactorSetup,
  useVerifyTwoFactor,
} from "@/features/auth/api";
import type { TwoFactorSetup } from "@/lib/api/types";

import { CodeInput } from "./code-input";
import { RecoveryCodes } from "./recovery-codes";

/** Only same-site paths are followed after sign-in. */
function safeNext(next: string | null) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

const message = (error: unknown) => (error instanceof Error ? error.message : "Sign-in failed");

type Step =
  | { name: "password"; error?: string }
  | { name: "verify" }
  | { name: "setup" }
  | { name: "recovery-codes"; codes: string[] };

/**
 * Sign-in: the password, then two-factor authentication, which is mandatory.
 * An admin without 2FA sets it up here on their first sign-in.
 */
export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [step, setStep] = useState<Step>({ name: "password" });

  const enter = () => {
    router.replace(safeNext(searchParams.get("next")));
    router.refresh();
  };
  // An expired second step (the MFA token lasts 5 minutes) starts over.
  const restart = (error: unknown) => setStep({ name: "password", error: message(error) });
  const onStepError = (error: unknown, show: (m: string) => void) =>
    error instanceof AuthStepError && error.status === 401 && /sign in again/i.test(error.message)
      ? restart(error)
      : show(message(error));

  switch (step.name) {
    case "password":
      return (
        <PasswordStep
          initialError={step.error}
          onDone={(setupRequired) => setStep(setupRequired ? { name: "setup" } : { name: "verify" })}
        />
      );
    case "verify":
      return <VerifyStep onDone={enter} onError={onStepError} onBack={() => setStep({ name: "password" })} />;
    case "setup":
      return (
        <SetupStep
          onDone={(codes) => setStep({ name: "recovery-codes", codes })}
          onError={onStepError}
          onBack={() => setStep({ name: "password" })}
        />
      );
    case "recovery-codes":
      return <SaveRecoveryCodes codes={step.codes} onDone={enter} />;
  }
}

const passwordSchema = z.object({
  email: z.email("Enter a valid email"),
  password: z.string().min(1, "Enter your password"),
});

function PasswordStep({ initialError, onDone }: { initialError?: string; onDone: (setupRequired: boolean) => void }) {
  const login = useLogin();
  const form = useForm<z.infer<typeof passwordSchema>>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const { setup_required } = await login.mutateAsync(values);
      onDone(setup_required);
    } catch (error) {
      form.setError("root", { message: message(error) });
    }
  });

  const { errors, isSubmitting, submitCount } = form.formState;
  // Why the admin is back here (e.g. the second step expired), until they retry.
  const rootError = errors.root?.message ?? (submitCount === 0 ? initialError : undefined);

  return (
    <form onSubmit={onSubmit} noValidate>
      <FieldGroup>
        <Field data-invalid={!!errors.email}>
          <FieldLabel htmlFor="email">Email</FieldLabel>
          <Input
            id="email"
            type="email"
            autoComplete="username"
            autoFocus
            aria-invalid={!!errors.email}
            {...form.register("email")}
          />
          <FieldError errors={[errors.email]} />
        </Field>
        <Field data-invalid={!!errors.password}>
          <FieldLabel htmlFor="password">Password</FieldLabel>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            aria-invalid={!!errors.password}
            {...form.register("password")}
          />
          <FieldError errors={[errors.password]} />
        </Field>
        {rootError && (
          <p role="alert" className="text-destructive text-sm">
            {rootError}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? "Signing in…" : "Sign in"}
        </Button>
      </FieldGroup>
    </form>
  );
}

interface SecondStepProps {
  onError: (error: unknown, show: (message: string) => void) => void;
  onBack: () => void;
}

function VerifyStep({ onDone, onError, onBack }: SecondStepProps & { onDone: () => void }) {
  const verify = useVerifyTwoFactor();
  const [useRecovery, setUseRecovery] = useState(false);
  const [value, setValue] = useState("");
  const [error, setError] = useState<string>();

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!value.trim()) return setError(useRecovery ? "Enter a recovery code" : "Enter the 6-digit code");
    setError(undefined);
    try {
      await verify.mutateAsync(useRecovery ? { recovery_code: value.trim() } : { code: value.trim() });
      onDone();
    } catch (e) {
      setValue("");
      onError(e, setError);
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      <FieldGroup>
        <Field data-invalid={!!error}>
          <FieldLabel htmlFor="code">{useRecovery ? "Recovery code" : "Code from your authenticator app"}</FieldLabel>
          {useRecovery ? (
            <Input
              id="code"
              autoFocus
              autoComplete="off"
              placeholder="XXXX-XXXX-XXXX"
              className="font-mono"
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          ) : (
            <CodeInput id="code" autoFocus value={value} onChange={(e) => setValue(e.target.value)} />
          )}
          {error && (
            <p role="alert" className="text-destructive text-sm">
              {error}
            </p>
          )}
        </Field>
        <Button type="submit" className="w-full" disabled={verify.isPending}>
          {verify.isPending ? "Checking…" : "Verify"}
        </Button>
        <div className="flex justify-between text-sm">
          <Button type="button" variant="link" className="h-auto p-0" onClick={onBack}>
            Back
          </Button>
          <Button
            type="button"
            variant="link"
            className="h-auto p-0"
            onClick={() => {
              setUseRecovery(!useRecovery);
              setValue("");
              setError(undefined);
            }}
          >
            {useRecovery ? "Use the authenticator app" : "Use a recovery code"}
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}

function SetupStep({ onDone, onError, onBack }: SecondStepProps & { onDone: (codes: string[]) => void }) {
  const setup = useTwoFactorSetup();
  const activate = useActivateTwoFactor();
  const [secret, setSecret] = useState<TwoFactorSetup>();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  const { mutateAsync: startSetup } = setup;

  // A new secret is created when the step opens.
  useEffect(() => {
    let cancelled = false;
    startSetup()
      .then((s) => !cancelled && setSecret(s))
      .catch((e) => !cancelled && onError(e, setError));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the step opens
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!code.trim()) return setError("Enter the 6-digit code");
    setError(undefined);
    try {
      const { recovery_codes } = await activate.mutateAsync(code.trim());
      onDone(recovery_codes);
    } catch (e) {
      setCode("");
      onError(e, setError);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="space-y-1">
        <h2 className="font-medium">Set up two-factor authentication</h2>
        <p className="text-muted-foreground text-sm">
          Required for every admin. Scan the QR code with an authenticator app (Google Authenticator, Microsoft
          Authenticator, 1Password, Authy…), then enter the code it shows.
        </p>
      </div>
      {secret ? (
        <div className="flex flex-col items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- a data URL from the API, nothing to optimise */}
          <img src={secret.qr_code} alt="QR code for your authenticator app" className="size-44 rounded-lg border" />
          <p className="text-muted-foreground text-center text-xs">
            Can&apos;t scan? Enter this key:
            <br />
            <code className="text-foreground font-mono break-all select-all">{secret.secret}</code>
          </p>
        </div>
      ) : (
        <Skeleton className="mx-auto size-44" />
      )}
      <FieldGroup>
        <Field data-invalid={!!error}>
          <FieldLabel htmlFor="setup-code">Code from the app</FieldLabel>
          <CodeInput id="setup-code" value={code} onChange={(e) => setCode(e.target.value)} disabled={!secret} />
          {error && (
            <p role="alert" className="text-destructive text-sm">
              {error}
            </p>
          )}
        </Field>
        <Button type="submit" className="w-full" disabled={!secret || activate.isPending}>
          {activate.isPending ? "Checking…" : "Turn on and sign in"}
        </Button>
        <Button type="button" variant="link" className="h-auto p-0 text-sm" onClick={onBack}>
          Back
        </Button>
      </FieldGroup>
    </form>
  );
}

function SaveRecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const [saved, setSaved] = useState(false);
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h2 className="font-medium">Save your recovery codes</h2>
        <p className="text-muted-foreground text-sm">
          If you lose your phone, each code signs you in once. They are shown only now.
        </p>
      </div>
      <RecoveryCodes codes={codes} />
      <div className="flex items-center gap-2">
        <Checkbox id="saved" checked={saved} onCheckedChange={(v) => setSaved(v === true)} />
        <Label htmlFor="saved" className="text-sm font-normal">
          I saved these codes somewhere safe
        </Label>
      </div>
      <Button className="w-full" disabled={!saved} onClick={onDone}>
        Continue
      </Button>
    </div>
  );
}
