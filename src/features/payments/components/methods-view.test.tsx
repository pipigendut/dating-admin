// @vitest-environment jsdom
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { TooltipProvider } from "@/components/ui/tooltip";
import { api } from "@/lib/api/client";
import type { MethodSupport, PaymentMethod, PaymentProvider } from "@/lib/api/types";
import { renderWithQuery } from "@/test/render";

import { MethodsView, cannotSwitchOn } from "./methods-view";

vi.mock("@/lib/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/client")>()),
  api: vi.fn(),
  uploadFile: vi.fn(),
}));
const mockCan = vi.fn<(permission: string) => boolean>(() => true);
vi.mock("@/features/auth/api", () => ({ usePermission: (p: string) => mockCan(p) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const providers: PaymentProvider[] = [
  {
    id: "mid",
    code: "midtrans",
    name: "Midtrans",
    kind: "gateway",
    is_active: true,
    configured: true,
    active_methods: 2,
  },
  { id: "xen", code: "xendit", name: "Xendit", kind: "gateway", is_active: false, configured: true, active_methods: 0 },
  {
    id: "rc",
    code: "revenuecat",
    name: "RevenueCat",
    kind: "store",
    is_active: false,
    configured: false,
    active_methods: 0,
  },
];

const support = (p: PaymentProvider, channel: string, fee_flat: number, fee_percent: number): MethodSupport => ({
  provider_id: p.id,
  provider_code: p.code,
  provider_name: p.name,
  provider_active: p.is_active,
  configured: p.configured,
  provider_channel: channel,
  fee_flat,
  fee_percent,
});

const method = (extra: Partial<PaymentMethod>): PaymentMethod => ({
  id: "m",
  code: "m",
  name: "M",
  group: "qris",
  platforms: ["web"],
  is_active: true,
  sort_order: 0,
  provider_id: "mid",
  supports: [],
  icon_url: null,
  updated_at: "2026-11-01T00:00:00Z",
  ...extra,
});

const methods = [
  method({
    id: "qris",
    code: "qris",
    name: "QRIS",
    supports: [support(providers[0], "qris", 0, 0.7), support(providers[1], "qris", 0, 0.63)],
  }),
  method({
    id: "card",
    code: "card",
    name: "Credit or Debit Card",
    group: "card",
    supports: [support(providers[0], "credit_card", 2000, 2.9)],
  }),
  method({
    id: "app_store",
    code: "app_store",
    name: "App Store",
    group: "store",
    platforms: ["ios"],
    is_active: false,
    provider_id: "rc",
    supports: [support(providers[2], "app_store", 0, 15)],
  }),
];

const render = () =>
  renderWithQuery(
    <TooltipProvider>
      <MethodsView />
    </TooltipProvider>,
  );

const puts = () => vi.mocked(api).mock.calls.filter(([, init]) => init?.method === "PUT");

describe("MethodsView", () => {
  beforeAll(() => {
    Element.prototype.scrollIntoView = vi.fn();
    Element.prototype.hasPointerCapture = vi.fn(() => false);
    Element.prototype.releasePointerCapture = vi.fn();
  });

  beforeEach(() => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    mockCan.mockImplementation(() => true);
    vi.mocked(api).mockReset();
    vi.mocked(api).mockImplementation(async (path) => {
      if (path === "/payments/providers") return providers;
      return methods;
    });
  });

  it("lists methods by group with their provider's channel and fee", async () => {
    render();
    const qris = (await screen.findByRole("switch", { name: "QRIS active" })).closest("tr")!;
    expect(within(qris).getByText("0,7%")).toBeInTheDocument();
    const card = screen.getByText("Credit or Debit Card").closest("tr")!;
    expect(within(card).getByText(/^2,9% \+ Rp\s2\.000$/)).toBeInTheDocument();
    expect(within(card).getByText("credit_card")).toBeInTheDocument();

    const store = screen.getByText("App Store").closest("tr")!;
    expect(within(store).getByRole("switch", { name: "App Store active" })).toBeDisabled();
    expect(within(store).getByText("Provider not configured")).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "RevenueCat switched on" })).toBeDisabled();
  });

  it("edits a provider's fee for a method", async () => {
    render();
    fireEvent.click(await screen.findByRole("button", { name: "Fee of QRIS: 0,7%" }));
    const dialog = await screen.findByRole("dialog", { name: "Fee of QRIS" });

    expect(within(dialog).getByLabelText("Percentage")).toHaveValue("0,7");
    fireEvent.change(within(dialog).getByLabelText("Percentage"), { target: { value: "0,8" } });
    fireEvent.change(within(dialog).getByLabelText("Flat amount"), { target: { value: "1.000" } });
    expect(within(dialog).getByText(/Rp\s1\.160 fee, Rp\s18\.840 left/)).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("button", { name: "Save fee" }));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith("/payments/methods/qris/providers/mid/fee", {
        method: "PUT",
        body: { fee_flat: 1000, fee_percent: 0.8 },
      }),
    );
  });

  it("sets the fee of another supporting provider, and refuses 100%", async () => {
    render();
    fireEvent.click(await screen.findByRole("button", { name: "Fee of QRIS: 0,7%" }));
    const dialog = await screen.findByRole("dialog");

    fireEvent.keyDown(within(dialog).getByRole("combobox", { name: "Provider" }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("option", { name: "Xendit" }));
    await waitFor(() => expect(within(dialog).getByLabelText("Percentage")).toHaveValue("0,63"));

    fireEvent.change(within(dialog).getByLabelText("Percentage"), { target: { value: "100" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save fee" }));
    expect(await within(dialog).findByText("From 0 to below 100")).toBeInTheDocument();
    expect(puts()).toHaveLength(0);

    fireEvent.change(within(dialog).getByLabelText("Percentage"), { target: { value: "0,6" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save fee" }));
    await waitFor(() => expect(puts()[0][0]).toBe("/payments/methods/qris/providers/xen/fee"));
  });

  it("says which methods keep a provider on instead of asking the API", async () => {
    render();
    fireEvent.click(await screen.findByRole("switch", { name: "Midtrans switched on" }));
    const dialog = await screen.findByRole("dialog", { name: "Midtrans is still in use" });
    expect(dialog).toHaveTextContent("2 active methods use it: QRIS and Credit or Debit Card.");
    expect(puts()).toHaveLength(0);
  });

  it("keeps an active method off a switched-off provider", async () => {
    render();
    fireEvent.pointerDown(await screen.findByRole("button", { name: "Provider of QRIS" }), {
      button: 0,
      ctrlKey: false,
    });
    fireEvent.click(await screen.findByRole("menuitem", { name: /Xendit/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Xendit is switched off. Switch it on under Providers, or keep Midtrans. Nothing was changed.",
    );
    expect(puts()).toHaveLength(0);
  });

  it("shows fees without edit buttons to viewers", async () => {
    mockCan.mockImplementation((p) => p !== "payments.manage");
    render();
    expect(await screen.findByText("0,7%")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Fee of/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Upload an icon/ })).not.toBeInTheDocument();
  });
});

describe("cannotSwitchOn", () => {
  it("needs a configured, active provider", () => {
    expect(cannotSwitchOn(methods[0])).toBeUndefined();
    expect(cannotSwitchOn(methods[2])?.short).toBe("Provider not configured");
    expect(cannotSwitchOn({ ...methods[0], provider_id: "xen" })?.long).toBe(
      "Xendit is switched off. Switch it on under Providers first.",
    );
    expect(cannotSwitchOn({ ...methods[0], provider_id: null })?.short).toBe("No provider");
  });
});
