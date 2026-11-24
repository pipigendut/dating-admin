"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DialogFooter } from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useSaveRole } from "@/features/admins/api";
import { useMe, useMeta } from "@/features/auth/api";
import type { Permission, PermissionDefinition, Role } from "@/lib/api/types";

const schema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  description: z.string().trim(),
  is_super: z.boolean(),
  permissions: z.array(z.string()),
});
type Values = z.infer<typeof schema>;

function groupBy(defs: PermissionDefinition[]) {
  const groups = new Map<string, PermissionDefinition[]>();
  for (const d of defs) groups.set(d.group, [...(groups.get(d.group) ?? []), d]);
  return [...groups];
}

export function RoleForm({ role, onDone }: { role?: Role; onDone: () => void }) {
  const save = useSaveRole();
  const { data: meta } = useMeta();
  const { data: me } = useMe();
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: role?.name ?? "",
      description: role?.description ?? "",
      is_super: role?.is_super ?? false,
      permissions: role?.permissions ?? [],
    },
  });
  const { errors, isSubmitting } = form.formState;
  const isSuper = useWatch({ control: form.control, name: "is_super" });
  // You can only grant what you hold yourself.
  const canGrant = (p: Permission) => !!me && (me.is_super || me.permissions.includes(p));

  const onSubmit = form.handleSubmit(async (v) => {
    await save
      .mutateAsync({ id: role?.id, ...v, permissions: v.is_super ? [] : (v.permissions as Permission[]) })
      .then(onDone)
      .catch(() => undefined);
  });

  return (
    <form onSubmit={onSubmit}>
      <FieldGroup>
        <Field data-invalid={!!errors.name}>
          <FieldLabel htmlFor="role-name">Name</FieldLabel>
          <Input id="role-name" aria-invalid={!!errors.name} {...form.register("name")} />
          <FieldError errors={[errors.name]} />
        </Field>
        <Field>
          <FieldLabel htmlFor="role-description">Description</FieldLabel>
          <Input id="role-description" {...form.register("description")} />
        </Field>
        {me?.is_super && (
          <Field orientation="horizontal">
            <Controller
              control={form.control}
              name="is_super"
              render={({ field }) => <Switch id="role-super" checked={field.value} onCheckedChange={field.onChange} />}
            />
            <div>
              <FieldLabel htmlFor="role-super">Full access</FieldLabel>
              <FieldDescription>Holds every permission, including ones added in the future.</FieldDescription>
            </div>
          </Field>
        )}

        {!isSuper && (
          <Controller
            control={form.control}
            name="permissions"
            render={({ field }) => {
              const toggle = (p: Permission, on: boolean) =>
                field.onChange(on ? [...field.value, p] : field.value.filter((x) => x !== p));
              return (
                <div className="grid gap-4 sm:grid-cols-2">
                  {groupBy(meta?.permissions ?? []).map(([group, defs]) => (
                    <FieldSet key={group} className="rounded-lg border p-3">
                      <FieldLegend variant="label">{group}</FieldLegend>
                      {defs.map((d) => (
                        <Field key={d.key} orientation="horizontal" data-disabled={!canGrant(d.key)}>
                          <Checkbox
                            id={`perm-${d.key}`}
                            checked={field.value.includes(d.key)}
                            disabled={!canGrant(d.key)}
                            onCheckedChange={(on) => toggle(d.key, on === true)}
                          />
                          <div>
                            <FieldLabel htmlFor={`perm-${d.key}`} className="font-normal">
                              {d.description}
                            </FieldLabel>
                            <FieldDescription>
                              <code className="text-xs">{d.key}</code>
                            </FieldDescription>
                          </div>
                        </Field>
                      ))}
                    </FieldSet>
                  ))}
                </div>
              );
            }}
          />
        )}

        <DialogFooter>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving…" : "Save role"}
          </Button>
        </DialogFooter>
      </FieldGroup>
    </form>
  );
}
