import crypto from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { db } from "./db";
import { can, isStaff, type Permission } from "./rbac";
import { isDemoEmail } from "./demo-accounts";

// Session: a signed, HTTP-only cookie. The signature uses HMAC-SHA256 with AUTH_SECRET.
// AUTH_SECRET must be set in production. Development gets a random per-process value, so no
// secret is ever stored in the repository.
const COOKIE = "koken_hub_session";
const MAX_AGE = 60 * 60 * 8; // 8 hours

let devSecret: string | null = null;

function secret(): string {
  const value = process.env.AUTH_SECRET;
  if (value && value.trim().length >= 16) return value;
  if (process.env.NODE_ENV === "production") throw new Error("AUTH_SECRET is not set, or it is shorter than 16 characters");
  devSecret ??= crypto.randomBytes(32).toString("hex");
  return devSecret;
}

export type Session = { userId: string; organizationId: string | null; roles: string[]; exp: number };

const sign = (body: string) => crypto.createHmac("sha256", secret()).update(body).digest("base64url");

export function createToken(session: Session): string {
  const body = Buffer.from(JSON.stringify(session)).toString("base64url");
  return `${body}.${sign(body)}`;
}

export function readToken(token: string | undefined | null): Session | null {
  if (!token) return null;
  const [body, mac] = token.split(".");
  if (!body || !mac) return null;
  const expected = sign(body);
  // Constant-time compare stops a timing attack on the signature.
  const a = Buffer.from(mac);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const session = JSON.parse(Buffer.from(body, "base64url").toString()) as Session;
    if (!session.userId || session.exp < Math.floor(Date.now() / 1000)) return null;
    return session;
  } catch {
    return null;
  }
}

export const hashPassword = (password: string) => bcrypt.hash(password, 12);
export const verifyPassword = (password: string, hash: string) => bcrypt.compare(password, hash);

export function setSessionCookie(session: Session) {
  cookies().set(COOKIE, createToken({ ...session, exp: Math.floor(Date.now() / 1000) + MAX_AGE }), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export function clearSessionCookie() {
  cookies().set(COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
}

export async function getSession(): Promise<Session | null> {
  return readToken(cookies().get(COOKIE)?.value);
}

export type CurrentUser = {
  id: string;
  email: string;
  name: string;
  organizationId: string | null;
  roles: string[];
  organization: { id: string; name: string; verificationStatus: string; country: string } | null;
};

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const session = await getSession();
  if (!session) return null;
  const user = await db.user.findUnique({
    where: { id: session.userId },
    include: { roles: { include: { role: true } }, organization: true },
  });
  if (!user || !user.isActive) return null;
  // A demo session that outlives the switch to production is dead too.
  if (isDemoEmail(user.email) && process.env.NODE_ENV === "production" && process.env.ALLOW_DEMO_LOGINS !== "true") return null;
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    organizationId: user.organizationId,
    roles: user.roles.map((r) => r.role.key),
    organization: user.organization
      ? {
          id: user.organization.id,
          name: user.organization.name,
          verificationStatus: user.organization.verificationStatus,
          country: user.organization.country,
        }
      : null,
  };
}

export function isVerified(user: CurrentUser): boolean {
  return Boolean(user.organizationId && user.organization?.verificationStatus === "VERIFIED");
}

/** Any signed-in user, or a redirect to login. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/partner/login");
  return user;
}

/** A signed-in user whose organization is verified. Staff bypass the organization check. */
export async function requireVerifiedUser(): Promise<CurrentUser> {
  const user = await requireUser();
  if (!isVerified(user) && !isStaff(user.roles)) redirect("/partner/verification");
  return user;
}

/** Staff member with a specific permission, or a 403 page. */
export async function requirePermission(permission: Permission): Promise<CurrentUser> {
  const user = await requireUser();
  if (!isStaff(user.roles) || !can(user.roles, permission)) redirect("/partner/portal?denied=" + permission);
  return user;
}

/** The organization id a partner may read. Never taken from a request body. */
export function tenantId(user: CurrentUser): string {
  if (user.organizationId) return user.organizationId;
  if (isStaff(user.roles)) return "";
  throw new Error("No organization on session");
}

export async function recordLogin(userId: string) {
  await db.user.update({ where: { id: userId }, data: { lastLoginAt: new Date(), failedLogins: 0 } });
}

export async function recordFailedLogin(userId: string) {
  await db.user.update({ where: { id: userId }, data: { failedLogins: { increment: 1 } } });
}
