// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import type { Me, ReportDetail, UserListItem } from "@/lib/api/types";
import { renderWithQuery } from "@/test/render";

import { BanForm, ReportReview } from "./report-review";

vi.mock("@/lib/api/client", () => ({ api: vi.fn(), errorMessage: (e: Error) => e.message }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const member = (id: string, name: string, extra: Partial<UserListItem> = {}): UserListItem => ({
  id,
  full_name: name,
  email: `${id}@x.test`,
  status: "active",
  is_premium: false,
  created_at: "2026-01-01T00:00:00Z",
  last_active_at: "2026-11-20T00:00:00Z",
  age: 30,
  ...extra,
});

const report = (extra: Partial<ReportDetail> = {}): ReportDetail => ({
  id: "r1",
  created_at: "2026-11-20T10:00:00Z",
  status: "open",
  reason: "harassment",
  details: "keeps insulting me",
  reporter: { user_id: "u-alice", name: "Alice" },
  reporter_total: 1,
  target: { entity_id: "e-bob", type: "user", user_id: "u-bob", name: "Bob", deleted: false },
  open_on_target: 3,
  from_chat: true,
  from_comment: false,
  evidence: [
    {
      sender_id: "u-bob",
      sender_name: "Bob",
      from_reporter: false,
      type: "text",
      content: "you are ugly",
      sent_at: "2026-11-20T09:00:00Z",
    },
    {
      sender_id: "u-alice",
      sender_name: "Alice",
      from_reporter: true,
      type: "text",
      content: "stop",
      sent_at: "2026-11-20T09:01:00Z",
    },
    { sender_id: "u-bob", sender_name: "Bob", from_reporter: false, type: "image", sent_at: "2026-11-20T09:02:00Z" },
  ],
  members: [member("u-bob", "Bob")],
  ...extra,
});

const me = (permissions: Me["permissions"]): Me =>
  ({ id: "a1", email: "a@x.test", name: "Mod", is_active: true, created_at: "", permissions, is_super: false }) as Me;

function serve(detail: ReportDetail, permissions: Me["permissions"]) {
  vi.mocked(api).mockImplementation(async (path: string) => {
    if (path === "/auth/me") return me(permissions);
    if (path === `/reports/${detail.id}`) return detail;
    if (path.endsWith("/action")) return { reports_closed: 3 };
    throw new Error(`unexpected ${path}`);
  });
}

describe("ReportReview", () => {
  beforeEach(() => {
    vi.mocked(api).mockReset();
  });
  afterEach(cleanup);

  it("shows the report, the open count and the chat evidence without media", async () => {
    serve(report(), ["reports.view", "reports.manage", "users.manage"]);
    renderWithQuery(<ReportReview id="r1" />);

    expect(await screen.findByText("keeps insulting me")).toBeInTheDocument();
    expect(screen.getByText("3 open reports")).toBeInTheDocument();
    expect(screen.getByText("you are ugly")).toBeInTheDocument();
    expect(screen.getByText(/Photo, not kept with the report/)).toBeInTheDocument();
    expect(screen.getByText("Their first report")).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: /Ban/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Dismiss/ })).toBeInTheDocument();
  });

  it("does not offer banning to a moderator without users.manage", async () => {
    serve(report(), ["reports.view", "reports.manage"]);
    renderWithQuery(<ReportReview id="r1" />);
    expect(await screen.findByText(/Banning needs/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Ban$/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Dismiss/ })).toBeInTheDocument();
  });

  it("marks a disbanded group and still lists its members from the report", async () => {
    serve(
      report({
        target: { entity_id: "e-g", type: "group", name: "Bob & Dave", deleted: true },
        members: [member("u-bob", "Bob"), member("u-dave", "Dave")],
      }),
      ["reports.view", "reports.manage", "users.manage"],
    );
    renderWithQuery(<ReportReview id="r1" />);
    expect(await screen.findByText("Disbanded")).toBeInTheDocument();
    expect(screen.getByText(/no longer exists. Its members when it was reported/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Dave/ })).toHaveAttribute("href", "/users/u-dave");
    expect(await screen.findByRole("button", { name: /Ban/ })).toBeEnabled();
  });

  it("offers no actions on a resolved report and says how it ended", async () => {
    serve(
      report({
        status: "actioned",
        resolved_by: "Mod",
        resolved_at: "2026-11-21T00:00:00Z",
        action_user: { user_id: "u-bob", name: "Bob" },
      }),
      ["reports.view", "reports.manage", "users.manage"],
    );
    renderWithQuery(<ReportReview id="r1" />);
    expect(await screen.findByText("by Mod")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Bob" })).toHaveAttribute("href", "/users/u-bob");
    expect(screen.queryByRole("button", { name: /Dismiss/ })).not.toBeInTheDocument();
  });
});

describe("BanForm", () => {
  beforeEach(() => {
    vi.mocked(api).mockReset();
    vi.mocked(api).mockResolvedValue({ reports_closed: 2 });
  });
  afterEach(cleanup);

  it("bans the reported user, with the reason prefilled", async () => {
    const onDone = vi.fn();
    renderWithQuery(<BanForm report={report()} onDone={onDone} />);
    expect(screen.queryByLabelText("Member to ban")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Ban and close reports" }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(api).toHaveBeenCalledWith("/reports/r1/action", {
      method: "POST",
      body: { user_id: "u-bob", ban_reason: "Harassment", note: "" },
    });
  });

  it("for a group, requires choosing the member", async () => {
    const onDone = vi.fn();
    const group = report({
      target: { entity_id: "e-g", type: "group", name: "Bob & Dave", deleted: false },
      members: [member("u-bob", "Bob"), member("u-dave", "Dave", { status: "banned" })],
    });
    renderWithQuery(<BanForm report={group} onDone={onDone} />);
    expect(screen.getByLabelText("Member to ban")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Ban and close reports" }));
    expect(await screen.findByText("Choose whom to ban")).toBeInTheDocument();
    expect(api).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });

  it("needs a ban reason", async () => {
    renderWithQuery(<BanForm report={report()} onDone={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Ban reason"), { target: { value: " " } });
    fireEvent.click(screen.getByRole("button", { name: "Ban and close reports" }));
    expect(await screen.findByText(/Give a reason/)).toBeInTheDocument();
    expect(api).not.toHaveBeenCalled();
  });
});
