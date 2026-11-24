import { describe, expect, it, vi } from "vitest";

import { refreshTokens } from "./session";

const tokens = {
  access_token: "new-access",
  access_expires_at: "2030-01-01T00:00:00Z",
  refresh_token: "new-refresh",
  refresh_expires_at: "2030-01-08T00:00:00Z",
};

describe("refreshTokens", () => {
  it("refreshes once when several requests arrive with the same token", async () => {
    // A second refresh with a used token would look like theft to the backend.
    const fetchMock = vi.fn<typeof fetch>(async () => Response.json({ data: tokens }));
    vi.stubGlobal("fetch", fetchMock);

    const results = await Promise.all([refreshTokens("rt-1"), refreshTokens("rt-1"), refreshTokens("rt-1")]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(results).toEqual([tokens, tokens, tokens]);
  });

  it("sends the refresh token and the client's headers", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => Response.json({ data: tokens }));
    vi.stubGlobal("fetch", fetchMock);

    await refreshTokens("rt-2", { "User-Agent": "Safari" });

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/\/api\/admin\/auth\/refresh$/);
    expect(JSON.parse(String(init?.body))).toEqual({ refresh_token: "rt-2" });
    expect(new Headers(init?.headers).get("User-Agent")).toBe("Safari");
  });

  it("returns null when the backend refuses the token", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () => Response.json({ message: "expired" }, { status: 401 })),
    );
    expect(await refreshTokens("rt-3")).toBeNull();
  });
});
