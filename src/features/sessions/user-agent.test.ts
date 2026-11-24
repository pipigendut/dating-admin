import { describe, expect, it } from "vitest";

import { describeUserAgent, isMobileUserAgent } from "./user-agent";

const UA = {
  chromeMac:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  safariIphone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
  edgeWindows:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
  firefoxLinux: "Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0",
  chromeAndroid:
    "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
};

describe("describeUserAgent", () => {
  it.each([
    [UA.chromeMac, "Chrome on macOS"],
    [UA.safariIphone, "Safari on iOS"],
    [UA.edgeWindows, "Edge on Windows"],
    [UA.firefoxLinux, "Firefox on Linux"],
    [UA.chromeAndroid, "Chrome on Android"],
    ["", "Unknown device"],
    ["curl/8.7.1", "curl/8.7.1"],
  ])("%s", (ua, label) => expect(describeUserAgent(ua)).toBe(label));
});

it("tells phones from computers", () => {
  expect(isMobileUserAgent(UA.safariIphone)).toBe(true);
  expect(isMobileUserAgent(UA.chromeAndroid)).toBe(true);
  expect(isMobileUserAgent(UA.chromeMac)).toBe(false);
});
