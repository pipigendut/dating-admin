"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";

import { Can } from "@/components/shared/can";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FormDialog } from "@/components/shared/form-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { ErrorState } from "@/components/shared/states";
import { ToneBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useDeleteRole, useRoles } from "@/features/admins/api";
import { useMe } from "@/features/auth/api";

import { RoleForm } from "./role-form";

export function RolesView() {
  const { data: roles, error, isPending } = useRoles();
  const { data: me } = useMe();
  const remove = useDeleteRole();

  return (
    <>
      <PageHeader
        title="Roles"
        description="What each kind of admin is allowed to do."
        actions={
          <Can permission="roles.manage">
            <FormDialog
              trigger={
                <Button>
                  <Plus /> New role
                </Button>
              }
              title="New role"
              className="sm:max-w-3xl"
            >
              {(close) => <RoleForm onDone={close} />}
            </FormDialog>
          </Can>
        }
      />
      {error && <ErrorState error={error} />}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {isPending && Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-48" />)}
        {roles?.map((role) => {
          const locked = role.is_super && !me?.is_super;
          return (
            <Card key={role.id}>
              <CardHeader className="flex flex-row items-start justify-between gap-2">
                <div className="space-y-1">
                  <CardTitle className="flex items-center gap-2">
                    {role.name}
                    {role.is_super && <ToneBadge tone="amber">Full access</ToneBadge>}
                  </CardTitle>
                  <CardDescription>{role.description || "No description"}</CardDescription>
                </div>
                <Can permission="roles.manage">
                  {!locked && (
                    <div className="flex">
                      <FormDialog
                        trigger={
                          <Button variant="ghost" size="icon" aria-label={`Edit ${role.name}`}>
                            <Pencil />
                          </Button>
                        }
                        title={`Edit ${role.name}`}
                        className="sm:max-w-3xl"
                      >
                        {(close) => <RoleForm role={role} onDone={close} />}
                      </FormDialog>
                      <ConfirmDialog
                        trigger={
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Delete ${role.name}`}
                            disabled={(role.admin_count ?? 0) > 0}
                          >
                            <Trash2 />
                          </Button>
                        }
                        title={`Delete ${role.name}?`}
                        description="Only roles that no admin holds can be deleted."
                        confirmLabel="Delete"
                        destructive
                        onConfirm={() => remove.mutateAsync(role.id)}
                      />
                    </div>
                  )}
                </Can>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p className="text-muted-foreground">{role.admin_count ?? 0} admin(s)</p>
                {role.is_super ? (
                  <p className="text-muted-foreground">Every permission, now and in the future.</p>
                ) : (
                  <div className="flex flex-wrap gap-1">
                    {role.permissions.length === 0 && <span className="text-muted-foreground">No permissions</span>}
                    {role.permissions.map((p) => (
                      <Badge key={p} variant="outline" className="font-mono text-[11px]">
                        {p}
                      </Badge>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </>
  );
}
