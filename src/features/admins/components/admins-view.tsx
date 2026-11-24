"use client";

import { KeyRound, MonitorSmartphone, MoreHorizontal, Pencil, Plus, Search, ShieldOff } from "lucide-react";
import { useEffect, useState } from "react";

import { Can } from "@/components/shared/can";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FormDialog } from "@/components/shared/form-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { ErrorState, TableEmpty, TableSkeleton } from "@/components/shared/states";
import { ToneBadge } from "@/components/shared/status-badge";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAdmins, useResetTwoFactor, useUpdateAdmin } from "@/features/admins/api";
import { useMe, usePermission } from "@/features/auth/api";
import type { SessionOwner } from "@/features/sessions/api";
import { RevokeAllButton, SessionList } from "@/features/sessions/components/sessions-card";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useUrlState } from "@/hooks/use-url-state";
import type { Admin } from "@/lib/api/types";
import { formatRelative } from "@/lib/format";

import { CreateAdminForm, EditAdminForm, ResetPasswordForm } from "./admin-forms";

const COLUMNS = 6;

function AdminSessions({ owner, canRevoke }: { owner: SessionOwner; canRevoke: boolean }) {
  // Your own sessions can always be managed.
  const revocable = owner === "me" || canRevoke;
  return (
    <div className="space-y-4">
      {revocable && (
        <div className="flex justify-end">
          <RevokeAllButton owner={owner} />
        </div>
      )}
      <SessionList owner={owner} canRevoke={revocable} />
    </div>
  );
}

function AdminRow({ admin }: { admin: Admin }) {
  const { data: me } = useMe();
  const canManage = usePermission("admins.manage");
  const update = useUpdateAdmin();
  const resetTwoFactor = useResetTwoFactor();
  const isSelf = me?.id === admin.id;
  // Only a super admin may reset someone's 2FA, and not their own.
  const canResetTwoFactor = !!me?.is_super && !isSelf && admin.two_factor_enabled;
  // Only a super admin can change a super admin.
  const locked = !!admin.role?.is_super && !me?.is_super;

  return (
    <TableRow>
      <TableCell>
        <div className="flex items-center gap-3">
          <UserAvatar name={admin.name} className="size-9" />
          <div>
            <div className="font-medium">
              {admin.name}{" "}
              {isSelf && (
                <Badge variant="outline" className="ml-1">
                  You
                </Badge>
              )}
            </div>
            <div className="text-muted-foreground text-xs">{admin.email}</div>
          </div>
        </div>
      </TableCell>
      <TableCell>
        {admin.role && <ToneBadge tone={admin.role.is_super ? "amber" : "gray"}>{admin.role.name}</ToneBadge>}
      </TableCell>
      <TableCell className="text-muted-foreground">
        {admin.last_login_at ? formatRelative(admin.last_login_at) : "Never"}
      </TableCell>
      <TableCell>
        {admin.two_factor_enabled ? (
          <ToneBadge tone="green">On</ToneBadge>
        ) : (
          <ToneBadge tone="gray">At next sign-in</ToneBadge>
        )}
      </TableCell>
      <TableCell>
        <Switch
          checked={admin.is_active}
          disabled={!canManage || isSelf || locked || update.isPending}
          onCheckedChange={(is_active) => update.mutate({ id: admin.id, is_active })}
          aria-label={admin.is_active ? "Deactivate" : "Activate"}
        />
      </TableCell>
      <TableCell className="text-right">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Actions">
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <FormDialog
              trigger={
                <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                  <MonitorSmartphone /> Sessions
                </DropdownMenuItem>
              }
              title={isSelf ? "Your sessions" : `${admin.name}'s sessions`}
              description="Browsers signed in to this account."
              className="sm:max-w-xl"
            >
              {() => <AdminSessions owner={isSelf ? "me" : { adminId: admin.id }} canRevoke={canManage && !locked} />}
            </FormDialog>
            {canManage && !locked && (
              <>
                <FormDialog
                  trigger={
                    <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                      <Pencil /> Edit
                    </DropdownMenuItem>
                  }
                  title={`Edit ${admin.name}`}
                >
                  {(close) => <EditAdminForm admin={admin} onDone={close} />}
                </FormDialog>
                <FormDialog
                  trigger={
                    <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                      <KeyRound /> Reset password
                    </DropdownMenuItem>
                  }
                  title={`Reset ${admin.name}'s password`}
                >
                  {(close) => <ResetPasswordForm admin={admin} onDone={close} />}
                </FormDialog>
                {canResetTwoFactor && (
                  <ConfirmDialog
                    trigger={
                      <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                        <ShieldOff /> Reset 2FA
                      </DropdownMenuItem>
                    }
                    title={`Reset ${admin.name}'s two-factor authentication?`}
                    description="For when they lost their authenticator app and recovery codes. They are signed out everywhere and set 2FA up again on their next sign-in."
                    confirmLabel="Reset 2FA"
                    destructive
                    onConfirm={() => resetTwoFactor.mutateAsync(admin.id)}
                  />
                )}
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  );
}

export function AdminsView() {
  const url = useUrlState();
  const page = url.getNumber("page", 1);
  const [search, setSearch] = useState(url.get("search") ?? "");
  const debounced = useDebouncedValue(search);
  useEffect(() => {
    if ((url.get("search") ?? "") !== debounced) url.set({ search: debounced });
  }, [debounced, url]);
  const { data, error, isPending } = useAdmins({ page, page_size: 20, search: url.get("search") });

  return (
    <>
      <PageHeader
        title="Admins"
        description="People who can sign in to this dashboard."
        actions={
          <Can permission="admins.manage">
            <FormDialog
              trigger={
                <Button>
                  <Plus /> New admin
                </Button>
              }
              title="New admin"
            >
              {(close) => <CreateAdminForm onDone={close} />}
            </FormDialog>
          </Can>
        }
      />
      <div className="relative max-w-sm">
        <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name or email"
          className="pl-8"
          aria-label="Search admins"
        />
      </div>
      {error && <ErrorState error={error} />}
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Admin</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Last sign-in</TableHead>
              <TableHead>2FA</TableHead>
              <TableHead>Active</TableHead>
              <TableHead className="w-16" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? (
              <TableSkeleton columns={COLUMNS} />
            ) : data?.items.length === 0 ? (
              <TableEmpty columns={COLUMNS} title="No admins found" />
            ) : (
              data?.items.map((admin) => <AdminRow key={admin.id} admin={admin} />)
            )}
          </TableBody>
        </Table>
      </div>
      {data && (
        <Pagination
          page={data.page}
          pageSize={data.page_size}
          total={data.total}
          onPageChange={(p) => url.set({ page: p })}
        />
      )}
    </>
  );
}
