import { describe, expect, it, vi, afterEach } from "vitest";
import { DEMO_LOGIN_DISABLED, demoLoginBlocked, demoLoginsAllowed, isDemoEmail } from "@/lib/demo-accounts";

describe("demo seed logins", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("recognises the seeded demo domains", () => {
    expect(isDemoEmail("admin@koken.local")).toBe(true);
    expect(isDemoEmail("buyer@demo.local")).toBe(true);
    expect(isDemoEmail("BUYER@DEMO.LOCAL")).toBe(true);
    expect(isDemoEmail("buyer@koken-inc.cn")).toBe(false);
    expect(isDemoEmail(null)).toBe(false);
  });

  it("blocks a demo account in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ALLOW_DEMO_LOGINS", "");
    expect(demoLoginsAllowed()).toBe(false);
    expect(demoLoginBlocked("admin@koken.local")).toBe(true);
    expect(demoLoginBlocked("buyer@koken-inc.cn")).toBe(false);
    expect(DEMO_LOGIN_DISABLED).toMatch(/disabled/i);
  });

  it("allows a demo account in development", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(demoLoginsAllowed()).toBe(true);
    expect(demoLoginBlocked("admin@koken.local")).toBe(false);
  });

  it("allows a local production build only when the switch is set on purpose", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ALLOW_DEMO_LOGINS", "true");
    expect(demoLoginBlocked("buyer@demo.local")).toBe(false);
  });
});
