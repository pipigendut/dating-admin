"use client";

import { BadgeCheck, Search, Sparkles } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { ErrorState, TableEmpty, TableSkeleton } from "@/components/shared/states";
import { UserStatusBadge } from "@/components/shared/status-badge";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useUsers } from "@/features/users/api";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useUrlState } from "@/hooks/use-url-state";
import type { UserStatus } from "@/lib/api/types";
import { formatDate, formatRelative } from "@/lib/format";

const ANY = "any";
const COLUMNS = 5;

export function UsersTable() {
  const url = useUrlState();
  const page = url.getNumber("page", 1);
  const status = url.get("status") as UserStatus | undefined;
  const verified = url.getBool("verified");
  const premium = url.getBool("premium");

  // The search box updates the URL once typing pauses.
  const [search, setSearch] = useState(url.get("search") ?? "");
  const debouncedSearch = useDebouncedValue(search);
  useEffect(() => {
    if ((url.get("search") ?? "") !== debouncedSearch) url.set({ search: debouncedSearch });
  }, [debouncedSearch, url]);

  const { data, error, isPending, isPlaceholderData } = useUsers({
    page,
    page_size: 20,
    search: url.get("search"),
    status,
    verified,
    premium,
  });

  return (
    <>
      <PageHeader title="Users" description="Everyone who signed up in the app." />

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-64 flex-1">
          <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or email"
            className="pl-8"
            aria-label="Search users"
          />
        </div>
        <FilterSelect
          label="Status"
          value={status ?? ANY}
          onChange={(v) => url.set({ status: v === ANY ? undefined : v })}
          options={[
            [ANY, "Any status"],
            ["active", "Active"],
            ["onboarding", "Onboarding"],
            ["banned", "Banned"],
          ]}
        />
        <FilterSelect
          label="Verification"
          value={verified === undefined ? ANY : String(verified)}
          onChange={(v) => url.set({ verified: v === ANY ? undefined : v })}
          options={[
            [ANY, "Verified or not"],
            ["true", "Verified"],
            ["false", "Not verified"],
          ]}
        />
        <FilterSelect
          label="Plan"
          value={premium === undefined ? ANY : String(premium)}
          onChange={(v) => url.set({ premium: v === ANY ? undefined : v })}
          options={[
            [ANY, "Any plan"],
            ["true", "Premium"],
            ["false", "Free"],
          ]}
        />
      </div>

      {error && <ErrorState error={error} />}

      <div className={`rounded-lg border transition-opacity ${isPlaceholderData ? "opacity-60" : ""}`}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>User</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Joined</TableHead>
              <TableHead>Last active</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? (
              <TableSkeleton columns={COLUMNS} />
            ) : data?.items.length === 0 ? (
              <TableEmpty columns={COLUMNS} title="No users found" description="Try another search or filter." />
            ) : (
              data?.items.map((user) => (
                <TableRow key={user.id} className="relative">
                  <TableCell>
                    <Link href={`/users/${user.id}`} className="flex items-center gap-3 after:absolute after:inset-0">
                      <UserAvatar name={user.full_name} src={user.photo_url} className="size-9" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 font-medium">
                          {user.full_name || "—"}
                          {user.verified_at && <BadgeCheck className="size-4 text-sky-500" aria-label="Verified" />}
                          {user.is_premium && <Sparkles className="size-4 text-amber-500" aria-label="Premium" />}
                        </div>
                        <div className="text-muted-foreground truncate text-xs">{user.email}</div>
                      </div>
                    </Link>
                  </TableCell>
                  <TableCell>
                    <UserStatusBadge status={user.status} />
                  </TableCell>
                  <TableCell className="text-muted-foreground">{user.location_city || "—"}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(user.created_at)}</TableCell>
                  <TableCell className="text-muted-foreground">{formatRelative(user.last_active_at)}</TableCell>
                </TableRow>
              ))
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

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: [string, string][];
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-44" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map(([v, text]) => (
          <SelectItem key={v} value={v}>
            {text}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
