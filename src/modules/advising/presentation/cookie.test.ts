import { describe, expect, it } from "vitest";

import {
  SESSION_COOKIE_NAME,
  SESSION_TTL_MS,
  resolveSecureCookie,
  sessionCookieOptions,
} from "./cookie";

describe("session cookie", () => {
  it("uses the mrdan_session name and a seven day ttl", () => {
    expect(SESSION_COOKIE_NAME).toBe("mrdan_session");
    expect(SESSION_TTL_MS).toBe(7 * 24 * 60 * 60 * 1000);
  });

  it("is httpOnly, sameSite=lax, path=/ and honors the secure flag", () => {
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
    const options = sessionCookieOptions(expiresAt, false);

    expect(options.httpOnly).toBe(true);
    expect(options.sameSite).toBe("lax");
    expect(options.path).toBe("/");
    expect(options.secure).toBe(false);
    expect(options.expires).toBe(expiresAt);
    expect(options.maxAge).toBe(7 * 24 * 60 * 60);
  });

  it("sets secure when the flag is on", () => {
    const options = sessionCookieOptions(new Date(Date.now() + 1000), true);

    expect(options.secure).toBe(true);
  });

  it("resolves auto from NODE_ENV and lets an explicit flag win", () => {
    expect(resolveSecureCookie("auto", true)).toBe(true);
    expect(resolveSecureCookie("auto", false)).toBe(false);
    expect(resolveSecureCookie("false", true)).toBe(false);
    expect(resolveSecureCookie("true", false)).toBe(true);
  });
});
