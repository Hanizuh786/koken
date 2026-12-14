// Seed logins (admin@koken.local, buyer@demo.local, …) must never work on a live site.
// The rule is here, in one module, so the login form, the session check and the tests agree.

const DEMO_DOMAINS = ["koken.local", "demo.local"];

export const DEMO_LOGIN_DISABLED = "Demo accounts are disabled on this installation. Use your real business account.";

/** True for an address on a reserved demo domain. Such a domain cannot be a real mailbox. */
export function isDemoEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const domain = email.toLowerCase().trim().split("@")[1] ?? "";
  return DEMO_DOMAINS.includes(domain);
}

/** Production refuses demo accounts unless ALLOW_DEMO_LOGINS=true is set on purpose (local testing). */
export function demoLoginsAllowed(): boolean {
  return process.env.NODE_ENV !== "production" || process.env.ALLOW_DEMO_LOGINS === "true";
}

export function demoLoginBlocked(email: string): boolean {
  return isDemoEmail(email) && !demoLoginsAllowed();
}
