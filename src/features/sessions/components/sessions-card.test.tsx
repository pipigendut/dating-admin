// @vitest-environment jsdom
import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import type { AdminSession } from "@/lib/api/types";
import { renderWithQuery } from "@/test/render";

import { RevokeAllButton, SessionList } from "./sessions-card";

vi.mock("@/lib/api/client", () => ({ api: vi.fn(), errorMessage: (e: Error) => e.message }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }) }));

const session = (overrides: Partial<AdminSession>): AdminSession => ({
  id: crypto.randomUUID(),
  signed_in_at: "2026-11-24T10:00:00Z",
  last_active_at: "2026-11-24T11:00:00Z",
  expires_at: "2026-12-01T10:00:00Z",
  ip: "203.0.113.7",
  user_agent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/131.0.0.0 Safari/537.36",
  current: false,
  ...overrides,
});

const phone = session({
  user_agent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Mobile/15E148 Safari/604.1",
});

describe("SessionList", () => {
  beforeEach(() => {
    vi.mocked(api).mockReset();
  });

  it("marks the current browser and offers sign-out there, revoke elsewhere", async () => {
    vi.mocked(api).mockResolvedValue([session({ current: true }), phone]);
    renderWithQuery(<SessionList owner="me" />);

    expect(await screen.findByText("This browser")).toBeInTheDocument();
    expect(screen.getByText("Chrome on macOS")).toBeInTheDocument();
    expect(screen.getByText("Safari on iOS")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Revoke" })).toHaveLength(1);
    expect(api).toHaveBeenCalledWith("/auth/sessions");
  });

  it("loads another admin's sessions from their endpoint, read-only without permission", async () => {
    vi.mocked(api).mockResolvedValue([phone]);
    renderWithQuery(<SessionList owner={{ adminId: "admin-7" }} canRevoke={false} />);

    expect(await screen.findByText("Safari on iOS")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Revoke" })).not.toBeInTheDocument();
    expect(api).toHaveBeenCalledWith("/admins/admin-7/sessions");
  });

  it("says so when there are none", async () => {
    vi.mocked(api).mockResolvedValue([]);
    renderWithQuery(<SessionList owner="me" />);
    expect(await screen.findByText("Not signed in anywhere.")).toBeInTheDocument();
  });

  it("shows the backend's error", async () => {
    vi.mocked(api).mockImplementation(async () => {
      throw new Error("You do not have permission");
    });
    renderWithQuery(<SessionList owner={{ adminId: "admin-7" }} />);
    expect(await screen.findByText("You do not have permission")).toBeInTheDocument();
  });
});

describe("RevokeAllButton", () => {
  it("is hidden when this browser is the only session", async () => {
    vi.mocked(api).mockResolvedValue([session({ current: true })]);
    renderWithQuery(
      <>
        <RevokeAllButton owner="me" />
        <SessionList owner="me" />
      </>,
    );
    await screen.findByText("This browser");
    expect(screen.queryByRole("button", { name: /Sign out other sessions/ })).not.toBeInTheDocument();
  });

  it("appears once there is another session", async () => {
    vi.mocked(api).mockResolvedValue([session({ current: true }), phone]);
    renderWithQuery(<RevokeAllButton owner="me" />);
    expect(await screen.findByRole("button", { name: /Sign out other sessions/ })).toBeInTheDocument();
  });
});
