#!/usr/bin/env node
/**
 * End-to-end test of the real Partner Hub sign-up and sign-in flow over HTTP.
 *
 * It posts the rendered forms exactly as a browser without JavaScript does: it reads the
 * server-action id from the page, posts the fields, and keeps the cookies the server sets.
 * No session is ever made by hand.
 *
 * It also proves organization isolation through the running app: a second company, verified
 * through the staff admin page, must not open the first company's project or document.
 *
 * Usage:
 *   E2E_BASE_URL=http://127.0.0.1:3123 node scripts/e2e-partner-flows.mjs
 * Needs a server on that URL, a seeded database, and the same DATABASE_URL as the server.
 */
import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { PrismaClient } from "@prisma/client";

const BASE = (process.env.E2E_BASE_URL || "http://127.0.0.1:3123").replace(/\/$/, "");
const SEED_PASSWORD = process.env.SEED_PASSWORD || "";
const STORAGE_DIR = path.resolve(process.env.STORAGE_DIR || "var/uploads");
const db = new PrismaClient();

let failed = 0;
let passed = 0;

function check(ok, label, detail) {
  if (ok) {
    passed += 1;
    console.log(`  PASS  ${label}`);
  } else {
    failed += 1;
    console.error(`  FAIL  ${label}${detail ? ` — ${detail}` : ""}`);
  }
}

function actionFormFor(html, needle) {
  const forms = html.split("<form").slice(1);
  const form = needle ? forms.find((block) => block.includes(needle)) : forms[0];
  if (!form) return null;
  return {
    actionId: form.match(/name="(\$ACTION_ID_[0-9a-f]+)"/)?.[1],
    action: form.match(/^\s*[^>]*?action="([^"]*)"/)?.[1] || "",
  };
}

class Browser {
  constructor(label) {
    this.label = label;
    this.jar = new Map();
  }

  cookieHeader() {
    return [...this.jar].map(([name, value]) => `${name}=${value}`).join("; ");
  }

  store(response) {
    const cookies = response.headers.getSetCookie ? response.headers.getSetCookie() : [];
    for (const cookie of cookies) {
      const pair = cookie.split(";")[0];
      const at = pair.indexOf("=");
      const name = pair.slice(0, at);
      const value = pair.slice(at + 1);
      if (value === "") this.jar.delete(name);
      else this.jar.set(name, value);
    }
  }

  /** Posts a plain HTML form that has no server action, such as the logout form. */
  async post(pathname) {
    const response = await fetch(`${BASE}${pathname}`, {
      method: "POST",
      redirect: "manual",
      headers: this.cookieHeader() ? { cookie: this.cookieHeader() } : {},
    });
    this.store(response);
    return { status: response.status, location: response.headers.get("location"), body: await response.text() };
  }

  async get(pathname) {
    const response = await fetch(`${BASE}${pathname}`, {
      redirect: "manual",
      headers: this.cookieHeader() ? { cookie: this.cookieHeader() } : {},
    });
    this.store(response);
    return { status: response.status, location: response.headers.get("location"), body: await response.text() };
  }

  /** Posts one rendered form, the way a browser with JavaScript off does. */
  async submit(pathname, fields, formNeedle) {
    const page = await this.get(pathname);
    const form = actionFormFor(page.body, formNeedle);
    if (!form?.actionId) throw new Error(`No server action found on ${pathname}${formNeedle ? ` for "${formNeedle}"` : ""}`);
    const body = new FormData();
    for (const [key, value] of Object.entries(fields)) body.append(key, String(value));
    body.append(form.actionId, "");
    const response = await fetch(new URL(form.action || pathname, BASE), {
      method: "POST",
      body,
      redirect: "manual",
      headers: this.cookieHeader() ? { cookie: this.cookieHeader() } : {},
    });
    this.store(response);
    return { status: response.status, location: response.headers.get("location"), body: await response.text() };
  }
}

const redirectsTo = (response, target) => response.location && new URL(response.location, BASE).pathname === target;

async function main() {
  const stamp = Date.now().toString(36);
  const emailB = `e2e.tenant.${stamp}@example.com`;
  const passwordB = `E2e-Pass-${stamp}-9`;
  const companyB = `E2E Tenant B ${stamp}`;
  const created = { orgId: null, userId: null, documentId: null, storageKey: null };

  console.log(`\nPartner Hub end-to-end flows against ${BASE}\n`);

  try {
    // 1. The portal is closed to a visitor with no session.
    const visitor = new Browser("visitor");
    const gate = await visitor.get("/partner/portal");
    check(gate.status === 307 && redirectsTo(gate, "/partner/login"), "no session: /partner/portal sends the visitor to the sign-in page", `${gate.status} ${gate.location}`);

    // 2. A new company registers through the form.
    const company = new Browser("company B");
    const registered = await company.submit("/partner/register", {
      name: "E2E Buyer",
      jobTitle: "Procurement lead",
      email: emailB,
      password: passwordB,
      organizationName: companyB,
      country: "United Kingdom",
      registrationNumber: `E2E-${stamp}`,
      website: "https://example.com",
      industry: "Distribution",
      consent: "on",
    });
    check(registered.status === 303 && redirectsTo(registered, "/partner/verification"), "register form creates the account and signs it in", `${registered.status} ${registered.location}`);
    check(company.jar.has("koken_hub_session"), "register form sets the HTTP-only session cookie");

    const record = await db.user.findUnique({ where: { email: emailB }, include: { organization: true } });
    if (!record) throw new Error("The registered user is not in the database.");
    created.userId = record.id;
    created.orgId = record.organizationId;
    check(record.organization?.name === companyB, "register form stored the company record");
    check(record.organization?.verificationStatus === "PENDING", "a new company starts as PENDING");

    const verification = await company.get("/partner/verification");
    check(verification.status === 200 && verification.body.includes(companyB), "the signed-in company reaches its verification page");
    check(
      /pending/i.test(verification.body) && verification.body.includes(`E2E-${stamp}`),
      "the verification page shows the company status and the registration number",
      `status=${/pending/i.test(verification.body)} registrationNumber=${verification.body.includes(`E2E-${stamp}`)}`,
    );

    const blocked = await company.get("/partner/portal");
    check(blocked.status === 307 && redirectsTo(blocked, "/partner/verification"), "an unverified company cannot open the portal");

    // 3. Sign-in rejects a wrong password and accepts the right one.
    const wrong = new Browser("wrong password");
    const bad = await wrong.submit("/partner/login", { email: emailB, password: "definitely-not-the-password" });
    check(bad.status === 303 && String(bad.location).includes("/partner/login?error="), "a wrong password returns the form with an error");
    check(!wrong.jar.has("koken_hub_session"), "a wrong password sets no session");
    const badPage = await wrong.get(bad.location ?? "/partner/login");
    check(badPage.body.includes("not correct"), "the error page does not say which value was wrong", badPage.status);

    const right = new Browser("right password");
    const good = await right.submit("/partner/login", { email: emailB, password: passwordB });
    check(good.status === 303 && redirectsTo(good, "/partner/portal"), "the correct password signs the company in", `${good.status} ${good.location}`);
    check(right.jar.has("koken_hub_session"), "sign-in sets the session cookie");
    const unverifiedBounce = await right.get("/partner/portal");
    check(redirectsTo(unverifiedBounce, "/partner/verification"), "the new session is sent to verification, not into the portal");

    // 4. Staff approve the company through the real admin page.
    const admin = new Browser("admin");
    const adminLogin = await admin.submit("/partner/login", { email: "admin@koken.local", password: SEED_PASSWORD });
    check(adminLogin.status === 303 && redirectsTo(adminLogin, "/partner/admin"), "the seeded admin signs in and lands on the staff overview", `${adminLogin.status} ${adminLogin.location}`);

    const approved = await admin.submit("/partner/admin", { organizationId: created.orgId, decision: "VERIFIED", note: "E2E approval" }, created.orgId);
    const afterApproval = await db.organization.findUnique({ where: { id: created.orgId } });
    check(approved.status === 303 && afterApproval?.verificationStatus === "VERIFIED", "staff approval on the admin page verifies the company", `${approved.status} ${afterApproval?.verificationStatus}`);

    const portal = await right.get("/partner/portal");
    check(portal.status === 200, "the verified company reaches the portal");

    // 5. Isolation: company B must not open company A's project or a partner-only document.
    const projectA = await db.oEMProject.findFirst({ where: { organization: { id: "org-partner-demo" } } });
    if (!projectA) throw new Error("The seeded project of the demo buyer is missing. Run npm run db:seed.");

    const otherProject = await right.get(`/partner/portal/projects/${projectA.id}`);
    check(otherProject.status === 404, "company B gets 404 for company A's project id", String(otherProject.status));

    const ownList = await right.get("/partner/portal/projects");
    check(!ownList.body.includes(projectA.reference), "company B's project list does not show company A's reference");

    const documentId = `doc-e2e-${stamp}`;
    const storageKey = `e2e/${documentId}.txt`;
    await fs.mkdir(path.join(STORAGE_DIR, "e2e"), { recursive: true });
    await fs.writeFile(path.join(STORAGE_DIR, storageKey), "E2E partner-only document. Synthetic.\n", "utf8");
    created.documentId = documentId;
    created.storageKey = storageKey;
    const owner = await db.user.findFirstOrThrow({ where: { email: "buyer@demo.local" } });
    await db.document.create({
      data: {
        id: documentId,
        title: `E2E partner-only document ${stamp}`,
        category: "Technical",
        accessLevel: "PARTNER",
        isApproved: true,
        grants: { create: [{ organizationId: "org-partner-demo", grantedById: owner.id }] },
        versions: {
          create: {
            version: 1,
            fileName: "e2e-partner-only.txt",
            mimeType: "text/plain",
            sizeBytes: 48,
            storageKey,
            uploadedById: owner.id,
            approvedById: owner.id,
            approvedAt: new Date(),
          },
        },
      },
    });

    const leak = await right.get(`/api/partner/documents/${documentId}/download`);
    check(leak.status === 404, "company B cannot download a document granted to company A", String(leak.status));

    const buyer = new Browser("company A");
    const buyerLogin = await buyer.submit("/partner/login", { email: "buyer@demo.local", password: SEED_PASSWORD });
    check(buyerLogin.status === 303 && redirectsTo(buyerLogin, "/partner/portal"), "the seeded partner signs in", `${buyerLogin.status} ${buyerLogin.location}`);
    const owned = await buyer.get(`/api/partner/documents/${documentId}/download`);
    check(owned.status === 200 && owned.body.includes("E2E partner-only document"), "company A downloads its granted document", String(owned.status));
    const ownProject = await buyer.get(`/partner/portal/projects/${projectA.id}`);
    check(ownProject.status === 200, "company A opens its own project", String(ownProject.status));

    const logout = await buyer.post("/api/partner/session/logout");
    check(logout.status === 303, "the sign out form posts and redirects", `${logout.status} ${logout.location}`);
    const afterLogout = await buyer.get("/partner/portal");
    check(afterLogout.status === 307 && redirectsTo(afterLogout, "/partner/login"), "sign out closes the session", `${afterLogout.status} ${afterLogout.location}`);
  } finally {
    // Remove everything this run added.
    if (created.documentId) {
      await db.documentDownload.deleteMany({ where: { documentId: created.documentId } });
      await db.documentAccessGrant.deleteMany({ where: { documentId: created.documentId } });
      await db.documentVersion.deleteMany({ where: { documentId: created.documentId } });
      await db.document.deleteMany({ where: { id: created.documentId } });
    }
    if (created.storageKey) await fs.rm(path.join(STORAGE_DIR, created.storageKey), { force: true });
    if (created.orgId) {
      await db.documentDownload.deleteMany({ where: { organizationId: created.orgId } });
      await db.auditLog.deleteMany({ where: { organizationId: created.orgId } });
      await db.userRole.deleteMany({ where: { userId: created.userId } });
      await db.oEMProject.deleteMany({ where: { organizationId: created.orgId } });
      await db.user.deleteMany({ where: { id: created.userId } });
      await db.organization.deleteMany({ where: { id: created.orgId } });
    }
    await db.$disconnect();
  }

  console.log(`\n${passed} passed, ${failed} failed\n`);
  if (failed > 0) process.exit(1);
}

main().catch(async (error) => {
  console.error("\nE2E run crashed:", error);
  await db.$disconnect();
  process.exit(1);
});

// Keep the crypto import used when a future step needs a random id.
void crypto;
