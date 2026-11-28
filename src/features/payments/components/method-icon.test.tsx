// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";

import { api, uploadFile } from "@/lib/api/client";
import type { PaymentMethod } from "@/lib/api/types";
import { renderWithQuery } from "@/test/render";

import { MethodCell, iconProblem } from "./method-icon";

vi.mock("@/lib/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/client")>()),
  api: vi.fn(),
  uploadFile: vi.fn(),
}));
vi.mock("@/features/auth/api", () => ({ usePermission: () => true }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const file = (type: string, size: number) => new File([new Uint8Array(size)], "icon", { type });

it("takes PNG, JPEG and WebP icons up to 1 MB", () => {
  expect(iconProblem(file("image/png", 1024 * 1024))).toBeUndefined();
  expect(iconProblem(file("image/webp", 10))).toBeUndefined();
  expect(iconProblem(file("image/png", 1024 * 1024 + 1))).toMatch(/up to 1 MB/);
  expect(iconProblem(file("image/gif", 10))).toMatch(/PNG, JPEG or WebP/);
});

describe("MethodCell", () => {
  const method = {
    id: "m1",
    code: "va_permata",
    name: "Permata Virtual Account",
    group: "va",
    icon_url: null,
  } as PaymentMethod;

  beforeEach(() => {
    vi.mocked(api).mockReset();
    vi.mocked(uploadFile).mockReset();
  });

  it("refuses a file the API would not take, without uploading", () => {
    renderWithQuery(<MethodCell method={method} />);
    fireEvent.change(screen.getByLabelText("Icon file for Permata Virtual Account"), {
      target: { files: [file("image/gif", 10)] },
    });
    expect(toast.error).toHaveBeenCalledWith("The icon was not saved", {
      description: "Only PNG, JPEG or WebP files up to 1 MB are allowed.",
    });
    expect(uploadFile).not.toHaveBeenCalled();
  });

  it("uploads a picked icon and shows it is uploading", async () => {
    let finish!: (v: unknown) => void;
    vi.mocked(uploadFile).mockResolvedValue({ id: "media-1" });
    vi.mocked(api).mockReturnValue(new Promise((r) => (finish = r)));
    renderWithQuery(<MethodCell method={method} />);
    expect(screen.getByRole("button", { name: "Upload an icon for Permata Virtual Account" })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Icon file for Permata Virtual Account"), {
      target: { files: [file("image/png", 10)] },
    });
    expect(await screen.findByText("Uploading icon…")).toBeInTheDocument();
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith("/payments/methods/m1/icon", { method: "PUT", body: { media_id: "media-1" } }),
    );
    finish([{ ...method, icon_url: "https://cdn/x.png" }]);
    expect(await screen.findByText("va_permata")).toBeInTheDocument();
  });
});
