"use client";

import { UserPlus, X } from "lucide-react";
import Link from "next/link";
import { useDeferredValue, useState } from "react";

import { Can } from "@/components/shared/can";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAddOrganizer, useRemoveOrganizer } from "@/features/events/api";
import { useUsers } from "@/features/users/api";
import type { SwipeeEvent } from "@/lib/api/types";
import { formatRelative } from "@/lib/format";

/** Find an active user to make an organizer. */
function OrganizerPicker({ event }: { event: SwipeeEvent }) {
  const [query, setQuery] = useState("");
  const search = useDeferredValue(query.trim());
  const add = useAddOrganizer(event.id);
  const { data, isFetching } = useUsers({ search, status: "active", page: 1, page_size: 5 });
  const taken = new Set(event.organizers?.map((o) => o.user_id));
  const results = search.length >= 2 ? (data?.items ?? []).filter((u) => !taken.has(u.id)) : [];

  return (
    <div className="space-y-2">
      <Input
        placeholder="Find a user by name or email"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label="Find a user to make an organizer"
      />
      {search.length >= 2 && (
        <ul className="divide-y rounded-lg border">
          {results.length === 0 ? (
            <li className="text-muted-foreground p-3 text-sm">{isFetching ? "Searching…" : "No active user found"}</li>
          ) : (
            results.map((u) => (
              <li key={u.id} className="flex items-center justify-between gap-3 p-2">
                <span className="flex min-w-0 items-center gap-2">
                  <UserAvatar name={u.full_name} src={u.photo_url} className="size-8" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{u.full_name}</span>
                    <span className="text-muted-foreground block truncate text-xs">{u.email}</span>
                  </span>
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={add.isPending}
                  onClick={() =>
                    add
                      .mutateAsync(u.id)
                      .then(() => setQuery(""))
                      .catch(() => undefined)
                  }
                >
                  <UserPlus /> Add
                </Button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}

export function EventOrganizers({ event }: { event: SwipeeEvent }) {
  const remove = useRemoveOrganizer(event.id);
  const editable = event.status !== "cancelled";
  const organizers = event.organizers ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Organizers</CardTitle>
        <CardDescription>
          They invite people, manage the quota and participants, and start and end the event from the app. They do not
          take part and are not ranked.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {organizers.length === 0 ? (
          <p className="text-muted-foreground text-sm">No organizer yet. The event cannot be published without one.</p>
        ) : (
          <ul className="divide-y">
            {organizers.map((o) => (
              <li key={o.user_id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <Link href={`/users/${o.user_id}`} className="min-w-0 hover:underline">
                  <span className="font-medium">{o.name}</span>
                  <span className="text-muted-foreground"> · {o.email}</span>
                </Link>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="text-muted-foreground text-xs">added {formatRelative(o.added_at)}</span>
                  {editable && (
                    <Can permission="events.manage">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="size-7"
                        aria-label={`Remove ${o.name}`}
                        disabled={remove.isPending}
                        onClick={() => remove.mutate(o.user_id)}
                      >
                        <X />
                      </Button>
                    </Can>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
        {editable && (
          <Can permission="events.manage">
            <OrganizerPicker event={event} />
          </Can>
        )}
      </CardContent>
    </Card>
  );
}
