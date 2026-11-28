// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { api, uploadFile } from "@/lib/api/client";
import type { Announcement, Meta } from "@/lib/api/types";
import { renderWithQuery } from "@/test/render";

import { AnnouncementForm } from "./announcement-form";

vi.mock("@/lib/api/client", () => ({ api: vi.fn(), uploadFile: vi.fn(), errorMessage: (e: Error) => e.message }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const EVENT_ID = "6f1c2d3e-4a5b-4c6d-8e9f-0a1b2c3d4e5f";

const meta: Partial<Meta> = {
  announcement_frequencies: ["once", "daily", "every_open"],
  announcement_audiences: ["all", "free", "premium", "new_users"],
  announcement_app_targets: [
    "app://events",
    "app://event/{id}",
    "app://plans",
    "app://likes",
    "app://redeem",
    "app://profile",
  ],
};

const events = {
  items: [{ id: EVENT_ID, title: "Speed Dating Jakarta", starts_at: "2026-12-05T12:00:00Z" }],
  page: 1,
  page_size: 100,
  total: 1,
};

const saved: Announcement = {
  id: "ann-1",
  title: "Speed dating is here",
  body: "Join our first event.",
  image_url: "https://cdn.example/speed.png",
  media: { id: "media-1", url: "https://cdn.example/speed.png" } as Announcement["media"],
  cta_label: "Join",
  cta_target: `app://event/${EVENT_ID}`,
  starts_at: "2026-11-20T00:00:00Z",
  ends_at: null,
  frequency: "daily",
  audience: "free",
  priority: 5,
  is_active: true,
  status: "running",
  view_count: 40,
  created_at: "2026-11-18T10:00:00Z",
  updated_at: "2026-11-18T10:00:00Z",
};

const fill = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

/** Opens a Radix select by keyboard and clicks an option. */
async function choose(label: string, option: string | RegExp) {
  fireEvent.keyDown(screen.getByRole("combobox", { name: label }), { key: "Enter" });
  fireEvent.click(await screen.findByRole("option", { name: option }));
  await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeInTheDocument());
}

function saveCalls() {
  return vi.mocked(api).mock.calls.filter(([path]) => path.startsWith("/announcements"));
}

function lastSave() {
  const [path, init] = saveCalls().at(-1)!;
  return { path, method: init?.method, body: init?.body as Record<string, unknown> };
}

async function submit(name = "Create announcement") {
  fireEvent.click(screen.getByRole("button", { name }));
  await waitFor(() => expect(saveCalls()).toHaveLength(1));
  return lastSave();
}

describe("AnnouncementForm", () => {
  beforeAll(() => {
    // Radix uses these, which jsdom lacks.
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
    vi.mocked(api).mockReset();
    vi.mocked(uploadFile).mockReset();
    vi.mocked(api).mockImplementation(async (path, init) => {
      if (path === "/meta") return meta;
      if (path === "/events") return events;
      return { ...saved, ...(init?.body as object) };
    });
  });

  it("creates an announcement with an uploaded image and no button", async () => {
    vi.mocked(uploadFile).mockResolvedValue({ id: "media-9", url: "https://cdn.example/new.png" });
    const onDone = vi.fn();
    const { container } = renderWithQuery(<AnnouncementForm onDone={onDone} />);

    fill("Title", "  What's new in Swipee ");
    fill("Text", "Group chats are here.");
    const file = new File(["png"], "news.png", { type: "image/png" });
    fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [file] } });
    await waitFor(() => expect(screen.getByRole("button", { name: "Replace image" })).toBeInTheDocument());
    expect(uploadFile).toHaveBeenCalledWith(file, "announcement_image");
    expect(screen.getByLabelText("Popup preview")).toHaveTextContent("What's new in Swipee");
    expect(screen.queryByLabelText("Button label")).not.toBeInTheDocument();

    const { path, method, body } = await submit();
    expect(path).toBe("/announcements");
    expect(method).toBe("POST");
    expect(body).toEqual({
      title: "What's new in Swipee",
      body: "Group chats are here.",
      media_id: "media-9",
      cta_label: "",
      cta_target: "",
      starts_at: null,
      ends_at: null,
      frequency: "once",
      audience: "all",
      priority: 0,
      is_active: true,
    });
    await waitFor(() => expect(onDone).toHaveBeenCalled());
  });

  it("sends an app screen as the button's target", async () => {
    renderWithQuery(<AnnouncementForm onDone={vi.fn()} />);
    fill("Title", "Someone likes you");
    fireEvent.click(screen.getByRole("radio", { name: /Screen in the app/ }));
    await choose("Screen", "Likes");
    fill("Button label", "See likes");
    await choose("Audience", "Free users");
    await choose("Shown", "Every app open");
    fill("Priority", "3");
    expect(screen.getByLabelText("Popup preview")).toHaveTextContent("See likes");

    expect((await submit()).body).toMatchObject({
      cta_label: "See likes",
      cta_target: "app://likes",
      audience: "free",
      frequency: "every_open",
      priority: 3,
    });
  });

  it("links to an event picked from the list", async () => {
    renderWithQuery(<AnnouncementForm onDone={vi.fn()} />);
    fill("Title", "Speed dating");
    fireEvent.click(screen.getByRole("radio", { name: /Screen in the app/ }));
    await choose("Screen", "An event");
    await choose("Event", /Speed Dating Jakarta/);
    expect(screen.getByLabelText("Event ID")).toHaveValue(EVENT_ID);
    fill("Button label", "Join");

    expect((await submit()).body).toMatchObject({ cta_label: "Join", cta_target: `app://event/${EVENT_ID}` });
  });

  it("links to an event by a pasted ID", async () => {
    renderWithQuery(<AnnouncementForm onDone={vi.fn()} />);
    fill("Title", "Speed dating");
    fireEvent.click(screen.getByRole("radio", { name: /Screen in the app/ }));
    await choose("Screen", "An event");
    fill("Button label", "Join");
    fill("Event ID", "not-an-id");
    fireEvent.click(screen.getByRole("button", { name: "Create announcement" }));
    expect(await screen.findByText("Pick an event or paste its ID")).toBeInTheDocument();

    fill("Event ID", ` ${EVENT_ID.toUpperCase()} `);
    expect((await submit()).body).toMatchObject({ cta_target: `app://event/${EVENT_ID}` });
  });

  it("sends a web link, which must be https", async () => {
    renderWithQuery(<AnnouncementForm onDone={vi.fn()} />);
    fill("Title", "Our blog");
    fireEvent.click(screen.getByRole("radio", { name: /Web link/ }));
    fill("Link", "http://swipee.example/blog");
    fill("Button label", "Read");
    fireEvent.click(screen.getByRole("button", { name: "Create announcement" }));
    expect(await screen.findByText("Enter a link starting with https://")).toBeInTheDocument();

    fill("Link", "https://swipee.example/blog");
    expect((await submit()).body).toMatchObject({ cta_label: "Read", cta_target: "https://swipee.example/blog" });
  });

  it("refuses a button label without a target, and a target without a label", async () => {
    renderWithQuery(<AnnouncementForm onDone={vi.fn()} />);
    fill("Title", "News");
    fireEvent.click(screen.getByRole("radio", { name: /Screen in the app/ }));
    fill("Button label", "Open");
    fireEvent.click(screen.getByRole("button", { name: "Create announcement" }));
    expect(await screen.findByText("Pick a screen")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("radio", { name: /Web link/ }));
    fireEvent.click(screen.getByRole("button", { name: "Create announcement" }));
    expect(await screen.findByText("Enter a link starting with https://")).toBeInTheDocument();

    fill("Link", "https://swipee.example");
    fill("Button label", "  ");
    fireEvent.click(screen.getByRole("button", { name: "Create announcement" }));
    expect(await screen.findByText("Give the button a label")).toBeInTheDocument();
    expect(saveCalls()).toHaveLength(0);
  });

  it("checks the title and the period", async () => {
    renderWithQuery(<AnnouncementForm onDone={vi.fn()} />);
    fill("Starts", "2026-12-10T10:00");
    fill("Ends", "2026-12-01T10:00");
    fireEvent.click(screen.getByRole("button", { name: "Create announcement" }));
    expect(await screen.findByText("Give the announcement a title")).toBeInTheDocument();
    expect(screen.getByText("It must end after it starts")).toBeInTheDocument();
    expect(saveCalls()).toHaveLength(0);
  });

  it("edits a saved announcement, keeping its image and event button", async () => {
    const onDone = vi.fn();
    renderWithQuery(<AnnouncementForm announcement={saved} onDone={onDone} />);
    expect(screen.getByRole("radio", { name: /Screen in the app/ })).toBeChecked();
    expect(screen.getByLabelText("Event ID")).toHaveValue(EVENT_ID);
    expect(screen.getByLabelText("Button label")).toHaveValue("Join");

    fill("Priority", "8");
    const { path, method, body } = await submit("Save");
    expect(path).toBe("/announcements/ann-1");
    expect(method).toBe("PUT");
    expect(body).toEqual({
      title: "Speed dating is here",
      body: "Join our first event.",
      media_id: "media-1",
      cta_label: "Join",
      cta_target: `app://event/${EVENT_ID}`,
      starts_at: "2026-11-20T00:00:00.000Z",
      ends_at: null,
      frequency: "daily",
      audience: "free",
      priority: 8,
      is_active: true,
    });
    await waitFor(() => expect(onDone).toHaveBeenCalled());
  });

  it("removes the image and the button when editing", async () => {
    renderWithQuery(<AnnouncementForm announcement={saved} onDone={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Remove image" }));
    fireEvent.click(screen.getByRole("radio", { name: /No button/ }));
    expect((await submit("Save")).body).toMatchObject({ media_id: null, cta_label: "", cta_target: "" });
  });
});
