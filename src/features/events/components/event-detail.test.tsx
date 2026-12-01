// @vitest-environment jsdom
import { cleanup, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import type { Me, SwipeeEvent } from "@/lib/api/types";
import { renderWithQuery } from "@/test/render";

import { EventDetail } from "./event-detail";

vi.mock("@/lib/api/client", () => ({ api: vi.fn(), errorMessage: (e: Error) => e.message }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const event = (extra: Partial<SwipeeEvent> = {}): SwipeeEvent => ({
  id: "e1",
  title: "Gala Night",
  description: "Dress nice",
  location: "Kemang",
  city: "Jakarta",
  starts_at: "2026-12-05T12:00:00Z",
  ends_at: "2026-12-05T16:00:00Z",
  status: "draft",
  quota: 10,
  max_quota: 20,
  primary_color: "#7C3AED",
  visibility: "private",
  secondary_color: "#F5F3FF",
  participant_kind: "user",
  participant_count: 3,
  organizers: [{ user_id: "u1", name: "Org", email: "org@x.test", added_at: "2026-11-20T00:00:00Z" }],
  created_at: "2026-11-20T00:00:00Z",
  ...extra,
});

function serve(e: SwipeeEvent, permissions: Me["permissions"] = ["events.view", "events.manage"]) {
  vi.mocked(api).mockImplementation(async (path: string) => {
    if (path === "/auth/me")
      return { id: "a", email: "a@x", name: "A", is_active: true, created_at: "", permissions, is_super: false };
    if (path === "/events/e1") return e;
    return { items: [], page: 1, page_size: 20, total: 0 };
  });
}

describe("EventDetail", () => {
  beforeEach(() => vi.mocked(api).mockReset());
  afterEach(cleanup);

  it.each([
    ["draft", ["Edit", "Publish", "Cancel event"]],
    ["published", ["Edit", "Start", "Cancel event"]],
    ["ongoing", ["Edit", "End", "Cancel event"]],
    ["ended", ["Edit"]],
    ["cancelled", []],
  ] as const)("offers the right actions for a %s event", async (status, labels) => {
    serve(event({ status }));
    renderWithQuery(<EventDetail id="e1" />);
    await screen.findByText("Dress nice");
    // Permission-gated actions appear once the admin is loaded.
    if (labels.length) await screen.findByRole("button", { name: new RegExp(labels[0]) });
    for (const label of ["Edit", "Publish", "Start", "End", "Cancel event"]) {
      const shown = screen.queryByRole("button", { name: new RegExp(`^${label}$`) }) !== null;
      expect(shown, `${label} on a ${status} event`).toBe((labels as readonly string[]).includes(label));
    }
  });

  it("cannot publish without an organizer", async () => {
    serve(event({ organizers: [] }));
    renderWithQuery(<EventDetail id="e1" />);
    expect(await screen.findByRole("button", { name: /Publish/ })).toBeDisabled();
  });

  it("shows no actions to an admin who can only view", async () => {
    serve(event({ status: "ongoing" }), ["events.view"]);
    renderWithQuery(<EventDetail id="e1" />);
    await screen.findByText("Dress nice");
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByRole("button", { name: /End|Edit/ })).not.toBeInTheDocument();
  });

  it("shows the participants against the quota and the theme", async () => {
    serve(event());
    renderWithQuery(<EventDetail id="e1" />);
    expect(await screen.findByText(/3 of 10/)).toBeInTheDocument();
    expect(screen.getByText("#7C3AED · #F5F3FF")).toBeInTheDocument();
  });
});
