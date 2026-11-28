// @vitest-environment jsdom
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError, api } from "@/lib/api/client";
import { renderWithQuery } from "@/test/render";

import { TestEmailDialog } from "./test-email-dialog";

vi.mock("@/lib/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/client")>()),
  api: vi.fn(),
}));
vi.mock("@/features/auth/api", () => ({ useMe: () => ({ data: { email: "nadia@swipee.app" } }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

async function open(props: Parameters<typeof TestEmailDialog>[0]) {
  renderWithQuery(<TestEmailDialog {...props} />);
  fireEvent.click(screen.getByRole("button", { name: "Send test email" }));
  return screen.findByRole("dialog", { name: "Send a test email" });
}

describe("TestEmailDialog", () => {
  beforeAll(() => {
    Element.prototype.scrollIntoView = vi.fn();
    Element.prototype.hasPointerCapture = vi.fn(() => false);
    Element.prototype.releasePointerCapture = vi.fn();
  });

  beforeEach(() => {
    vi.mocked(api).mockReset();
  });

  it("sends to the admin's own address through the selected provider, and shows the message id", async () => {
    vi.mocked(api).mockResolvedValue({ provider: "resend", message_id: "msg_123" });
    const dialog = await open({ providers: ["resend", "smtp"] });
    expect(within(dialog).getByLabelText("Send to")).toHaveValue("nadia@swipee.app");

    fireEvent.click(within(dialog).getByRole("button", { name: "Send" }));
    const status = await within(dialog).findByRole("status");
    expect(status).toHaveTextContent("Sent through resend.");
    expect(status).toHaveTextContent("Message ID msg_123");
    expect(api).toHaveBeenCalledWith("/configs/email/test", { method: "POST", body: { to: "nadia@swipee.app" } });
  });

  it("tests another provider, and shows the provider's reason when it refuses", async () => {
    vi.mocked(api).mockRejectedValue(new ApiError(400, "smtp could not send: 535 authentication failed"));
    const dialog = await open({ providers: ["resend", "smtp"], provider: "smtp" });
    fireEvent.change(within(dialog).getByLabelText("Send to"), { target: { value: " ops@swipee.app " } });

    fireEvent.click(within(dialog).getByRole("button", { name: "Send" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Not sent. smtp could not send: 535 authentication failed",
    );
    expect(api).toHaveBeenCalledWith("/configs/email/test", {
      method: "POST",
      body: { to: "ops@swipee.app", provider: "smtp" },
    });
  });

  it("asks for a valid address before sending", async () => {
    const dialog = await open({ providers: ["resend"] });
    fireEvent.change(within(dialog).getByLabelText("Send to"), { target: { value: "not-an-email" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Send" }));
    expect(await within(dialog).findByText("An email address")).toBeInTheDocument();
    await waitFor(() => expect(api).not.toHaveBeenCalled());
  });
});
