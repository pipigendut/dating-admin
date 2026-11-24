"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMe } from "@/features/auth/api";
import { useCreateAdmin, useResetAdminPassword, useRoles, useUpdateAdmin } from "@/features/admins/api";
import type { Admin, Role } from "@/lib/api/types";

export const PASSWORD_MIN = 12;
export const passwordSchema = z.string().min(PASSWORD_MIN, `At least ${PASSWORD_MIN} characters`);

/** Roles the signed-in admin may hand out: never a super role unless they are super. */
function useAssignableRoles(): Role[] {
  const { data: roles } = useRoles();
  const { data: me } = useMe();
  if (!roles || !me) return [];
  return roles.filter((r) => me.is_super || (!r.is_super && r.permissions.every((p) => me.permissions.includes(p))));
}

function RoleSelect({ value, onChange, invalid }: { value: string; onChange: (v: string) => void; invalid?: boolean }) {
  const roles = useAssignableRoles();
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-invalid={invalid}>
        <SelectValue placeholder="Choose a role" />
      </SelectTrigger>
      <SelectContent>
        {roles.map((r) => (
          <SelectItem key={r.id} value={r.id}>
            {r.name}
            {r.is_super ? " (full access)" : ""}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

const createSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  email: z.email("Enter a valid email"),
  password: passwordSchema,
  role_id: z.string().min(1, "Choose a role"),
});

export function CreateAdminForm({ onDone }: { onDone: () => void }) {
  const create = useCreateAdmin();
  const form = useForm<z.infer<typeof createSchema>>({
    resolver: zodResolver(createSchema),
    defaultValues: { name: "", email: "", password: "", role_id: "" },
  });
  const { errors, isSubmitting } = form.formState;

  return (
    <form
      onSubmit={form.handleSubmit(async (v) =>
        create
          .mutateAsync(v)
          .then(onDone)
          .catch(() => undefined),
      )}
    >
      <FieldGroup>
        <Field data-invalid={!!errors.name}>
          <FieldLabel htmlFor="admin-name">Name</FieldLabel>
          <Input id="admin-name" aria-invalid={!!errors.name} {...form.register("name")} />
          <FieldError errors={[errors.name]} />
        </Field>
        <Field data-invalid={!!errors.email}>
          <FieldLabel htmlFor="admin-email">Email</FieldLabel>
          <Input
            id="admin-email"
            type="email"
            autoComplete="off"
            aria-invalid={!!errors.email}
            {...form.register("email")}
          />
          <FieldError errors={[errors.email]} />
        </Field>
        <Field data-invalid={!!errors.password}>
          <FieldLabel htmlFor="admin-password">Initial password</FieldLabel>
          <Input
            id="admin-password"
            type="password"
            autoComplete="new-password"
            aria-invalid={!!errors.password}
            {...form.register("password")}
          />
          <FieldDescription>Share it privately; they can change it after signing in.</FieldDescription>
          <FieldError errors={[errors.password]} />
        </Field>
        <Field data-invalid={!!errors.role_id}>
          <FieldLabel>Role</FieldLabel>
          <Controller
            control={form.control}
            name="role_id"
            render={({ field }) => (
              <RoleSelect value={field.value} onChange={field.onChange} invalid={!!errors.role_id} />
            )}
          />
          <FieldError errors={[errors.role_id]} />
        </Field>
        <DialogFooter>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Creating…" : "Create admin"}
          </Button>
        </DialogFooter>
      </FieldGroup>
    </form>
  );
}

const editSchema = z.object({ name: z.string().trim().min(1, "Name is required"), role_id: z.string().min(1) });

export function EditAdminForm({ admin, onDone }: { admin: Admin; onDone: () => void }) {
  const update = useUpdateAdmin();
  const form = useForm<z.infer<typeof editSchema>>({
    resolver: zodResolver(editSchema),
    defaultValues: { name: admin.name, role_id: admin.role?.id ?? "" },
  });
  const { errors, isSubmitting } = form.formState;

  return (
    <form
      onSubmit={form.handleSubmit(async (v) =>
        update
          .mutateAsync({ id: admin.id, ...v })
          .then(onDone)
          .catch(() => undefined),
      )}
    >
      <FieldGroup>
        <Field data-invalid={!!errors.name}>
          <FieldLabel htmlFor="edit-name">Name</FieldLabel>
          <Input id="edit-name" aria-invalid={!!errors.name} {...form.register("name")} />
          <FieldError errors={[errors.name]} />
        </Field>
        <Field>
          <FieldLabel>Role</FieldLabel>
          <Controller
            control={form.control}
            name="role_id"
            render={({ field }) => <RoleSelect value={field.value} onChange={field.onChange} />}
          />
          <FieldDescription>Takes effect on their next request.</FieldDescription>
        </Field>
        <DialogFooter>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
      </FieldGroup>
    </form>
  );
}

const resetSchema = z.object({ password: passwordSchema });

export function ResetPasswordForm({ admin, onDone }: { admin: Admin; onDone: () => void }) {
  const reset = useResetAdminPassword();
  const form = useForm<z.infer<typeof resetSchema>>({
    resolver: zodResolver(resetSchema),
    defaultValues: { password: "" },
  });
  const { errors, isSubmitting } = form.formState;

  return (
    <form
      onSubmit={form.handleSubmit(async (v) =>
        reset
          .mutateAsync({ id: admin.id, ...v })
          .then(onDone)
          .catch(() => undefined),
      )}
    >
      <FieldGroup>
        <Field data-invalid={!!errors.password}>
          <FieldLabel htmlFor="reset-password">New password</FieldLabel>
          <Input
            id="reset-password"
            type="password"
            autoComplete="new-password"
            aria-invalid={!!errors.password}
            {...form.register("password")}
          />
          <FieldDescription>{admin.name} is signed out of every session.</FieldDescription>
          <FieldError errors={[errors.password]} />
        </Field>
        <DialogFooter>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving…" : "Set password"}
          </Button>
        </DialogFooter>
      </FieldGroup>
    </form>
  );
}
