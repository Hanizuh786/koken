"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { clearSessionCookie, getCurrentUser, hashPassword, recordFailedLogin, recordLogin, requireUser, setSessionCookie, verifyPassword } from "@/lib/auth";
import { loginSchema, registerSchema, verificationSchema } from "@/lib/validation";
import { rateLimit, resetRateLimit } from "@/lib/ratelimit";
import { logAudit } from "@/lib/audit";
import { DEMO_LOGIN_DISABLED, demoLoginBlocked } from "@/lib/demo-accounts";

const back = (path: string, message: string) => `${path}?error=${encodeURIComponent(message)}`;

export async function registerAction(formData: FormData) {
  const parsed = registerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(back("/partner/register", parsed.error.issues[0]?.message ?? "Check the form."));
  const data = parsed.data;

  const existing = await db.user.findUnique({ where: { email: data.email } });
  if (existing) redirect(back("/partner/register", "An account with this email already exists."));

  const partnerRole = await db.role.findUnique({ where: { key: "VERIFIED_PARTNER" } });
  if (!partnerRole) redirect(back("/partner/register", "Platform setup is incomplete. Contact the administrator."));

  const organization = await db.organization.create({
    data: {
      name: data.organizationName,
      country: data.country,
      registrationNumber: data.registrationNumber || null,
      website: data.website || null,
      industry: data.industry || null,
      verificationStatus: "PENDING",
      verificationNote: "Awaiting business verification submission.",
    },
  });

  const user = await db.user.create({
    data: {
      email: data.email,
      passwordHash: await hashPassword(data.password),
      name: data.name,
      jobTitle: data.jobTitle || null,
      organizationId: organization.id,
      roles: { create: [{ roleId: partnerRole.id }] },
    },
  });

  await logAudit({
    actorId: user.id,
    actorRole: "VERIFIED_PARTNER",
    action: "organization.registered",
    entity: "Organization",
    entityId: organization.id,
    organizationId: organization.id,
  });

  setSessionCookie({ userId: user.id, organizationId: organization.id, roles: ["VERIFIED_PARTNER"], exp: 0 });
  redirect("/partner/verification");
}

export async function loginAction(formData: FormData) {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(back("/partner/login", "Enter a valid email and password."));

  // Seeded demo logins stop working on a production deployment.
  if (demoLoginBlocked(parsed.data.email)) redirect(back("/partner/login", DEMO_LOGIN_DISABLED));

  const key = `login:${parsed.data.email}`;
  const limit = rateLimit(key, 8, 10 * 60 * 1000);
  if (!limit.ok) redirect(back("/partner/login", `Too many attempts. Try again in ${limit.retryAfter} seconds.`));

  const user = await db.user.findUnique({
    where: { email: parsed.data.email },
    include: { roles: { include: { role: true } }, organization: true },
  });
  // Same message for an unknown email and a wrong password: do not reveal which accounts exist.
  if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    if (user) await recordFailedLogin(user.id);
    redirect(back("/partner/login", "Email or password is not correct."));
  }
  if (!user.isActive) redirect(back("/partner/login", "This account is disabled. Contact the administrator."));
  if (user.organization?.verificationStatus === "SUSPENDED") redirect(back("/partner/login", "This organization is suspended."));
  if (user.failedLogins >= 10) redirect(back("/partner/login", "This account is locked after too many failed attempts. Contact the administrator."));

  resetRateLimit(key);
  await recordLogin(user.id);
  const roles = user.roles.map((r) => r.role.key);
  setSessionCookie({ userId: user.id, organizationId: user.organizationId, roles, exp: 0 });

  const staff = roles.some((role) => role !== "VERIFIED_PARTNER");
  redirect(staff ? "/partner/admin" : "/partner/portal");
}

export async function logoutAction() {
  clearSessionCookie();
  redirect("/partner");
}

export async function submitVerificationAction(formData: FormData) {
  const user = await requireUser();
  if (!user.organizationId) redirect(back("/partner/verification", "Your account has no company record."));

  const parsed = verificationSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(back("/partner/verification", parsed.error.issues[0]?.message ?? "Check the form."));

  await db.organization.update({
    where: { id: user.organizationId },
    data: {
      registrationNumber: parsed.data.registrationNumber,
      website: parsed.data.website || null,
      legalContactName: parsed.data.legalContactName,
      legalContactEmail: parsed.data.legalContactEmail,
      verificationStatus: "UNDER_REVIEW",
      verificationNote: parsed.data.note,
    },
  });

  await logAudit({
    actorId: user.id,
    action: "organization.verification_submitted",
    entity: "Organization",
    entityId: user.organizationId,
    organizationId: user.organizationId,
  });

  redirect("/partner/verification?sent=1");
}

export async function updateCompanyAction(formData: FormData) {
  const user = await requireUser();
  if (!user.organizationId) redirect(back("/partner/portal/settings", "Your account has no company record."));
  const name = String(formData.get("name") || "").trim();
  const country = String(formData.get("country") || "").trim();
  const website = String(formData.get("website") || "").trim();
  if (name.length < 2 || country.length < 2) redirect(back("/partner/portal/settings", "Company name and country are required."));

  await db.organization.update({ where: { id: user.organizationId }, data: { name, country, website: website || null } });
  await logAudit({ actorId: user.id, action: "organization.updated", entity: "Organization", entityId: user.organizationId, organizationId: user.organizationId });
  redirect("/partner/portal/settings?saved=1");
}

export async function switchDemoUserAction() {
  const user = await getCurrentUser();
  if (!user) redirect("/partner/login");
  redirect("/partner/portal");
}
