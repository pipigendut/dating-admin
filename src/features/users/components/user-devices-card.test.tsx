// @vitest-environment jsdom
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import type { UserDevice } from "@/lib/api/types";
import { renderWithQuery } from "@/test/render";

import { UserDevicesCard, deviceLabel } from "./user-devices-card";

vi.mock("@/lib/api/client", () => ({ api: vi.fn(), errorMessage: (e: Error) => e.message }));
const mockCan = vi.fn(() => true);
vi.mock("@/features/auth/api", () => ({ usePermission: () => mockCan() }));
vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));

const device = (overrides: Partial<UserDevice>): UserDevice => ({
  id: crypto.randomUUID(),
  device_id: "install-1",
  platform: "ios",
  device_name: "Ayu's iPhone",
  device_model: "iPhone 15",
  os_version: "iOS 18.1",
  app_version: "1.2.0",
  user_agent: "",
  last_ip: "203.0.113.7",
  push: true,
  first_seen_at: "2026-11-01T10:00:00Z",
  last_login_at: "2026-11-20T10:00:00Z",
  last_seen_at: "2026-11-27T09:00:00Z",
  signed_out_at: null,
  ...overrides,
});

const phone = device({});
const browser = device({
  platform: "web",
  device_name: "",
  device_model: "",
  os_version: "",
  user_agent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/131.0.0.0 Safari/537.36",
  push: false,
});
const oldPhone = device({
  platform: "android",
  device_name: "",
  device_model: "Pixel 7",
  signed_out_at: "2026-11-10T10:00:00Z",
});

describe("deviceLabel", () => {
  it("names app devices by name or model, browsers by browser and OS", () => {
    expect(deviceLabel(phone)).toBe("Ayu's iPhone");
    expect(deviceLabel(oldPhone)).toBe("Pixel 7");
    expect(deviceLabel(browser)).toBe("Chrome on macOS");
    expect(deviceLabel(device({ device_name: "", device_model: "" }))).toBe("iOS device");
  });
});

describe("UserDevicesCard", () => {
  beforeEach(() => {
    vi.mocked(api).mockReset();
    mockCan.mockReturnValue(true);
  });

  it("lists devices with their state, and offers sign-out only for signed-in ones", async () => {
    vi.mocked(api).mockResolvedValue([phone, browser, oldPhone]);
    renderWithQuery(<UserDevicesCard id="user-1" />);

    expect(await screen.findByText("2 signed in · 1 signed out")).toBeInTheDocument();
    expect(api).toHaveBeenCalledWith("/users/user-1/devices");

    const rows = screen.getAllByRole("listitem");
    expect(within(rows[0]).getByText("Ayu's iPhone")).toBeInTheDocument();
    expect(within(rows[0]).getByText("Push on")).toBeInTheDocument();
    expect(within(rows[0]).getByText(/iPhone 15 · iOS 18\.1 · app 1\.2\.0/)).toBeInTheDocument();
    expect(within(rows[1]).getByText("Chrome on macOS")).toBeInTheDocument();
    expect(within(rows[1]).getByText("Push off")).toBeInTheDocument();
    expect(within(rows[2]).getByText("Signed out")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Sign out" })).toHaveLength(2);
  });

  it("signs a device out after confirming", async () => {
    vi.mocked(api)
      .mockResolvedValueOnce([phone])
      .mockResolvedValueOnce([{ ...phone, signed_out_at: "2026-11-28T10:00:00Z", push: false }]);
    renderWithQuery(<UserDevicesCard id="user-1" />);

    fireEvent.click(await screen.findByRole("button", { name: "Sign out" }));
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Sign out" }));

    await waitFor(() =>
      expect(api).toHaveBeenLastCalledWith(`/users/user-1/devices/${phone.id}/sign-out`, { method: "POST" }),
    );
    expect(await screen.findByText("Signed out")).toBeInTheDocument();
  });

  it("is read-only without users.manage", async () => {
    mockCan.mockReturnValue(false);
    vi.mocked(api).mockResolvedValue([phone]);
    renderWithQuery(<UserDevicesCard id="user-1" />);
    await screen.findByText("Ayu's iPhone");
    expect(screen.queryByRole("button", { name: "Sign out" })).not.toBeInTheDocument();
  });

  it("says so when there are none", async () => {
    vi.mocked(api).mockResolvedValue([]);
    renderWithQuery(<UserDevicesCard id="user-1" />);
    expect(await screen.findByText("Has not signed in on any device.")).toBeInTheDocument();
  });
});
