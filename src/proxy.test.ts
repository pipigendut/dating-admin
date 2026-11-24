import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { proxy } from "./proxy";

const request = (path: string, signedIn = false) =>
  new NextRequest(`http://dashboard.test${path}`, {
    headers: signedIn ? { cookie: "swipee_admin_rt=token" } : {},
  });

describe("proxy", () => {
  it("sends a signed-out visitor to sign in, remembering where they were going", () => {
    const res = proxy(request("/users?page=2"));
    expect(res.status).toBe(307);
    const location = new URL(res.headers.get("location")!);
    expect(location.pathname).toBe("/login");
    expect(location.searchParams.get("next")).toBe("/users?page=2");
  });

  it("does not add ?next for the home page", () => {
    expect(proxy(request("/")).headers.get("location")).toBe("http://dashboard.test/login");
  });

  it("lets a signed-in admin through, and away from the sign-in page", () => {
    expect(proxy(request("/users", true)).headers.get("location")).toBeNull();
    expect(proxy(request("/login", true)).headers.get("location")).toBe("http://dashboard.test/");
  });

  it("shows the sign-in page to a signed-out visitor", () => {
    expect(proxy(request("/login")).headers.get("location")).toBeNull();
  });
});
