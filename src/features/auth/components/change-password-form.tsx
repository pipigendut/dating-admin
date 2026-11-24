"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { passwordSchema } from "@/features/admins/components/admin-forms";
import { useChangePassword } from "@/features/auth/api";

const schema = z
  .object({
    current_password: z.string().min(1, "Enter your current password"),
    new_password: passwordSchema,
    confirm: z.string(),
  })
  .refine((v) => v.new_password === v.confirm, { message: "The passwords do not match", path: ["confirm"] });

export function ChangePasswordForm() {
  const change = useChangePassword();
  const queryClient = useQueryClient();
  const router = useRouter();
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { current_password: "", new_password: "", confirm: "" },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async ({ current_password, new_password }) => {
    try {
      await change.mutateAsync({ current_password, new_password });
      // Changing the password ends every session, this one included.
      toast.success("Password changed. Sign in again with the new password.");
      await fetch("/api/auth/logout", { method: "POST" });
      queryClient.clear();
      router.replace("/login");
      router.refresh();
    } catch {
      // reported by the mutation cache
    }
  });

  return (
    <Card className="max-w-md">
      <CardHeader>
        <CardTitle>Change password</CardTitle>
        <CardDescription>You will be signed out of every device.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit}>
          <FieldGroup>
            {(
              [
                ["current_password", "Current password", "current-password"],
                ["new_password", "New password", "new-password"],
                ["confirm", "Repeat the new password", "new-password"],
              ] as const
            ).map(([name, label, autoComplete]) => (
              <Field key={name} data-invalid={!!errors[name]}>
                <FieldLabel htmlFor={name}>{label}</FieldLabel>
                <Input
                  id={name}
                  type="password"
                  autoComplete={autoComplete}
                  aria-invalid={!!errors[name]}
                  {...form.register(name)}
                />
                <FieldError errors={[errors[name]]} />
              </Field>
            ))}
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Saving…" : "Change password"}
            </Button>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
