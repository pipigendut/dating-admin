// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ConfigsView } from "@/features/configs/components/configs-view";
import { api } from "@/lib/api/client";
import type { ConfigEntry } from "@/lib/api/types";

vi.mock("@/lib/api/client", async (orig) => ({ ...(await orig<object>()), api: vi.fn() }));
vi.mock("@/features/auth/api", async (orig) => ({ ...(await orig<object>()), usePermission: () => true }));

const configs: ConfigEntry[] = [
  { key: "help_page", value: "<h1>Help</h1>", kind: "html", description: "The help page" },
  { key: "boost_duration_minutes", value: 60, kind: "int", description: "Boost" },
];

describe("ConfigsView", () => {
  let client: QueryClient;
  const wrap = ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client }, children);

  beforeEach(() => {
    client = new QueryClient();
    vi.mocked(api).mockImplementation(async (path: string) => (path.startsWith("/configs/rate-limits") ? [] : configs) as never);
  });

  it("edits an html config as text, saves it as a string and previews it in a sandbox", async () => {
    render(<ConfigsView />, { wrapper: wrap });
    const editor = await screen.findByRole("textbox", { name: "help_page" });
    fireEvent.change(editor, { target: { value: "<h1>Help</h1><p>Mail us</p>" } });

    fireEvent.click(screen.getByRole("button", { name: /preview/i }));
    const frame = await screen.findByTitle("Preview of help_page");
    expect(frame.getAttribute("sandbox")).toBe("");
    expect(frame.getAttribute("srcdoc")).toContain("<p>Mail us</p>");

    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    const saves = screen.getAllByRole("button", { name: /save/i });
    fireEvent.click(saves[0]);
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith("/configs/help_page", {
        method: "PUT",
        body: { value: "<h1>Help</h1><p>Mail us</p>" },
      }),
    );
  });
});
