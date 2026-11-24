// @vitest-environment jsdom
import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import type { UserBlocks } from "@/lib/api/types";
import { renderWithQuery } from "@/test/render";

import { UserBlocksCard } from "./user-blocks-card";

vi.mock("@/lib/api/client", () => ({ api: vi.fn(), errorMessage: (e: Error) => e.message }));

const when = "2026-11-20T10:00:00Z";
const blocker = (name: string, extra: Partial<UserBlocks["blocked_by"][number]> = {}) => ({
  user_id: `id-${name}`,
  name,
  created_at: when,
  ...extra,
});

describe("UserBlocksCard", () => {
  beforeEach(() => {
    vi.mocked(api).mockReset();
  });

  it("lists both directions, linking to users and labelling groups", async () => {
    vi.mocked(api).mockResolvedValue({
      blocked: [
        { entity_id: "e1", entity_type: "user", user_id: "u-bob", name: "Bob", created_at: when },
        { entity_id: "e2", entity_type: "group", name: "Dave & Carol", created_at: when },
      ],
      blocked_by: [blocker("Carol"), blocker("Dave", { group_name: "Alice & Bob" })],
    } satisfies UserBlocks);
    renderWithQuery(<UserBlocksCard id="u-alice" />);

    expect(await screen.findByRole("link", { name: "Bob" })).toHaveAttribute("href", "/users/u-bob");
    expect(screen.getByText("Group")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Dave" })).toHaveAttribute("href", "/users/id-Dave");
    expect(screen.getByText(/blocked the group “Alice & Bob”/)).toBeInTheDocument();
    expect(screen.queryByText(/Blocked by \d+ people/)).not.toBeInTheDocument();
    expect(api).toHaveBeenCalledWith("/users/u-alice/blocks");
  });

  it("flags a user blocked by several different people", async () => {
    vi.mocked(api).mockResolvedValue({
      blocked: [],
      // dave twice (directly and via a group) counts once
      blocked_by: [blocker("Carol"), blocker("Dave"), blocker("Dave", { group_name: "G" }), blocker("Erin")],
    } satisfies UserBlocks);
    renderWithQuery(<UserBlocksCard id="u-x" />);
    expect(await screen.findByText("Blocked by 3 people")).toBeInTheDocument();
  });

  it("says nobody when there are no blocks", async () => {
    vi.mocked(api).mockResolvedValue({ blocked: [], blocked_by: [] } satisfies UserBlocks);
    renderWithQuery(<UserBlocksCard id="u-x" />);
    expect(await screen.findAllByText("Nobody")).toHaveLength(2);
  });
});
