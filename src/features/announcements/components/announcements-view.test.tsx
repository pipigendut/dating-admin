// @vitest-environment jsdom
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import type { Announcement } from "@/lib/api/types";
import { renderWithQuery } from "@/test/render";

import { AnnouncementsView } from "./announcements-view";

vi.mock("@/lib/api/client", () => ({ api: vi.fn(), errorMessage: (e: Error) => e.message }));
const mockCan = vi.fn(() => true);
vi.mock("@/features/auth/api", () => ({ usePermission: () => mockCan(), useMeta: () => ({ data: undefined }) }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/announcements",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const announcement = (extra: Partial<Announcement>): Announcement => ({
  id: crypto.randomUUID(),
  title: "News",
  body: "",
  image_url: null,
  cta_label: null,
  cta_target: null,
  starts_at: null,
  ends_at: null,
  frequency: "once",
  audience: "all",
  priority: 0,
  is_active: true,
  status: "running",
  view_count: 0,
  created_at: "2026-11-18T10:00:00Z",
  updated_at: "2026-11-18T10:00:00Z",
  ...extra,
});

const items = [
  announcement({
    title: "Speed dating is here",
    image_url: "https://cdn.example/speed.png",
    cta_label: "See events",
    cta_target: "app://events",
    audience: "premium",
    frequency: "daily",
    priority: 10,
    view_count: 12840,
    starts_at: "2026-11-20T10:00:00Z",
    ends_at: "2026-12-31T10:00:00Z",
  }),
  announcement({ title: "Holiday break", status: "paused", is_active: false }),
  announcement({ title: "New Year party", status: "scheduled", audience: "new_users", frequency: "every_open" }),
  announcement({ title: "Launch week", status: "ended" }),
];

const row = (title: string) => screen.getByText(title).closest("tr")!;

describe("AnnouncementsView", () => {
  beforeEach(() => {
    vi.mocked(api).mockReset();
    mockCan.mockReturnValue(true);
    vi.mocked(api).mockImplementation(async (_path, init) =>
      init?.method === "DELETE" ? null : { items, page: 1, page_size: 20, total: items.length },
    );
  });

  it("lists announcements with their status, audience, frequency and views", async () => {
    renderWithQuery(<AnnouncementsView />);
    await screen.findByText("Speed dating is here");
    expect(api).toHaveBeenCalledWith("/announcements", expect.objectContaining({ query: { page: 1, page_size: 20 } }));

    const speed = row("Speed dating is here");
    expect(within(speed).getByText("Running")).toBeInTheDocument();
    expect(within(speed).getByText("Premium users")).toBeInTheDocument();
    expect(within(speed).getByText("Once a day")).toBeInTheDocument();
    expect(within(speed).getByText("12,840")).toBeInTheDocument();
    expect(within(speed).getByText("10")).toBeInTheDocument();
    expect(within(speed).getByText("Button: See events")).toBeInTheDocument();
    expect(within(speed).getByText(/^20 Nov 2026 – 31 Dec 2026$/)).toBeInTheDocument();

    expect(within(row("Holiday break")).getByText("Paused")).toBeInTheDocument();
    const party = row("New Year party");
    expect(within(party).getByText("Scheduled")).toBeInTheDocument();
    expect(within(party).getByText("New users")).toBeInTheDocument();
    expect(within(party).getByText("Every app open")).toBeInTheDocument();
    expect(within(row("Launch week")).getByText("Ended")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New announcement" })).toBeInTheDocument();
  });

  it("asks before deleting, then calls DELETE", async () => {
    renderWithQuery(<AnnouncementsView />);
    fireEvent.click(await screen.findByRole("button", { name: "Delete Launch week" }));
    expect(await screen.findByText("Delete this announcement?")).toBeInTheDocument();
    expect(api).not.toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ method: "DELETE" }));

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(api).toHaveBeenCalledWith(`/announcements/${items[3].id}`, { method: "DELETE" }));
    await waitFor(() => expect(screen.queryByText("Delete this announcement?")).not.toBeInTheDocument());
  });

  it("offers no create, edit or delete without announcements.manage", async () => {
    mockCan.mockReturnValue(false);
    renderWithQuery(<AnnouncementsView />);
    await screen.findByText("Speed dating is here");
    expect(screen.queryByRole("button", { name: "New announcement" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Edit / })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Delete / })).not.toBeInTheDocument();
  });
});
