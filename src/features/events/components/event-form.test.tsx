// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { renderWithQuery } from "@/test/render";

import { EventForm } from "./event-form";

vi.mock("@/lib/api/client", () => ({ api: vi.fn(), uploadFile: vi.fn(), errorMessage: (e: Error) => e.message }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const fill = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe("EventForm", () => {
  beforeEach(() => {
    // Radix's radio group measures itself; jsdom has no ResizeObserver.
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    vi.mocked(api).mockReset();
    vi.mocked(api).mockImplementation(async (_path, init) => ({ id: "e1", ...(init?.body as object) }));
  });
  afterEach(cleanup);

  it("creates a draft with normalized colors and ISO times", async () => {
    const onDone = vi.fn();
    renderWithQuery(<EventForm onDone={onDone} />);
    fill("Title", "  Gala Night ");
    fill("Starts", "2026-12-05T19:00");
    fill("Ends", "2026-12-05T23:00");
    fill("Primary color", "7c3aed");
    fill("Secondary color", "#f5f3ff");
    fireEvent.click(screen.getByRole("radio", { name: /Public/ }));
    fireEvent.click(screen.getByRole("button", { name: "Create draft" }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    const [path, init] = vi.mocked(api).mock.calls[0];
    expect(path).toBe("/events");
    expect(init?.method).toBe("POST");
    const body = init?.body as Record<string, unknown>;
    expect(body).toMatchObject({
      title: "Gala Night",
      primary_color: "#7C3AED",
      secondary_color: "#F5F3FF",
      quota: 50,
      max_quota: 100,
      visibility: "public",
    });
    expect(body.starts_at).toBe(new Date("2026-12-05T19:00").toISOString());
  });

  it("refuses an end before the start, a maximum below the quota and a bad color", async () => {
    renderWithQuery(<EventForm onDone={vi.fn()} />);
    fill("Title", "Gala");
    fill("Starts", "2026-12-05T19:00");
    fill("Ends", "2026-12-05T18:00");
    fill("Quota", "20");
    fill("Maximum quota", "10");
    fill("Primary color", "purple");
    fireEvent.click(screen.getByRole("button", { name: "Create draft" }));
    expect(await screen.findByText("It must end after it starts")).toBeInTheDocument();
    expect(screen.getByText("The maximum must be at least the quota")).toBeInTheDocument();
    expect(screen.getByText("A color like #E11D48")).toBeInTheDocument();
    expect(api).not.toHaveBeenCalled();
  });

  it("warns about colors that are hard to read", async () => {
    renderWithQuery(<EventForm onDone={vi.fn()} />);
    fill("Primary color", "#808080");
    expect(await screen.findByRole("alert")).toHaveTextContent(/primary/);
  });
});
