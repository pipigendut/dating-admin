import { afterEach, describe, expect, it, vi } from "vitest";

import { backendFetch, clientHeaders } from "./backend";

function stubFetch() {
  const fetchMock = vi.fn<typeof fetch>(async () => new Response("{}"));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("backendFetch", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("only reaches the admin API and attaches the token", async () => {
    const fetchMock = stubFetch();
    await backendFetch("users/42/ban", { method: "POST", accessToken: "tok", search: "?a=1" });

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("http://localhost:8080/api/admin/users/42/ban?a=1");
    expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer tok");
    expect(init?.redirect).toBe("error");
  });

  it.each(["../v1/users", "users/../../v1", "a/./b", "a\\b"])(
    "refuses a path that leaves the admin API: %s",
    (path) => {
      stubFetch();
      expect(() => backendFetch(path)).toThrow("invalid backend path");
    },
  );

  it("encodes each segment so it cannot add path or query parts", async () => {
    const fetchMock = stubFetch();
    await backendFetch("configs/a?b=c#d");
    expect(String(fetchMock.mock.calls[0][0])).toBe("http://localhost:8080/api/admin/configs/a%3Fb%3Dc%23d");
  });
});

describe("clientHeaders", () => {
  const request = (headers: Record<string, string>) => new Request("http://dashboard.test/api/auth/login", { headers });

  it("passes the browser's user agent on", () => {
    expect(clientHeaders(request({ "user-agent": "Firefox" }), false)).toEqual({ "User-Agent": "Firefox" });
  });

  it("ignores X-Forwarded-For unless a proxy is trusted, since browsers can send it", () => {
    expect(clientHeaders(request({ "x-forwarded-for": "6.6.6.6" }), false)).toEqual({});
  });

  it("behind a trusted proxy, uses the address the proxy appended", () => {
    const headers = clientHeaders(request({ "x-forwarded-for": "6.6.6.6, 203.0.113.7" }), true);
    expect(headers["X-Forwarded-For"]).toBe("203.0.113.7");
  });
});
