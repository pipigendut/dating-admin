// @vitest-environment jsdom
import { screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import type { Me } from "@/lib/api/types";
import { renderWithQuery } from "@/test/render";

import { Can } from "./can";

vi.mock("@/lib/api/client", () => ({ api: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }) }));

const me = (overrides: Partial<Me>): Me =>
  ({
    id: "a1",
    email: "a@x.test",
    name: "A",
    is_active: true,
    created_at: "",
    permissions: [],
    is_super: false,
    ...overrides,
  }) as Me;

describe("Can", () => {
  beforeEach(() => {
    vi.mocked(api).mockReset();
  });

  it("shows its children to an admin holding the permission", async () => {
    vi.mocked(api).mockResolvedValue(me({ permissions: ["users.manage"] }));
    renderWithQuery(<Can permission="users.manage">Ban user</Can>);
    expect(await screen.findByText("Ban user")).toBeInTheDocument();
  });

  it("shows the fallback to an admin without it", async () => {
    vi.mocked(api).mockResolvedValue(me({ permissions: ["users.view"] }));
    renderWithQuery(
      <Can permission="users.manage" fallback="Read only">
        Ban user
      </Can>,
    );
    expect(await screen.findByText("Read only")).toBeInTheDocument();
    expect(screen.queryByText("Ban user")).not.toBeInTheDocument();
  });

  it("lets a super admin do anything", async () => {
    vi.mocked(api).mockResolvedValue(me({ is_super: true }));
    renderWithQuery(<Can permission="roles.manage">Edit roles</Can>);
    expect(await screen.findByText("Edit roles")).toBeInTheDocument();
  });

  it("hides the children while the admin is still loading", async () => {
    let resolve!: (value: Me) => void;
    vi.mocked(api).mockReturnValue(new Promise<Me>((r) => (resolve = r)));
    renderWithQuery(<Can permission="users.manage">Ban user</Can>);
    await waitFor(() => expect(api).toHaveBeenCalled());
    expect(screen.queryByText("Ban user")).not.toBeInTheDocument();

    resolve(me({ permissions: ["users.manage"] }));
    expect(await screen.findByText("Ban user")).toBeInTheDocument();
  });
});
