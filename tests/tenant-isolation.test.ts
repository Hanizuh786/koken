import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { documentForOrganization, documentsForOrganization, projectForOrganization, projectsForOrganization } from "@/lib/tenant";

// Database-backed tenant isolation test. Two companies, each with a project. One partner-only
// document is granted to company A. Every query below is the same query the pages and the
// download route use, so a change that drops the organization scope fails here.
// Needs a database with the schema: run `npm run db:push` first (CI does the same).

const db = new PrismaClient();
const suffix = `t${Date.now().toString(36)}`;
const ids = {
  orgA: `org-a-${suffix}`,
  orgB: `org-b-${suffix}`,
  userA: `user-a-${suffix}`,
  userB: `user-b-${suffix}`,
  projectA: `project-a-${suffix}`,
  projectB: `project-b-${suffix}`,
  grantedDoc: `doc-granted-${suffix}`,
  internalDoc: `doc-internal-${suffix}`,
};

let ready = false;

beforeAll(async () => {
  try {
    for (const [key, label] of [
      ["VERIFIED_PARTNER", "Verified partner"],
      ["SUPER_ADMIN", "Super admin"],
    ]) {
      await db.role.upsert({ where: { key }, update: {}, create: { key, label } });
    }
    const partnerRole = await db.role.findUniqueOrThrow({ where: { key: "VERIFIED_PARTNER" } });

    for (const [orgId, name] of [
      [ids.orgA, `Isolation Test A ${suffix}`],
      [ids.orgB, `Isolation Test B ${suffix}`],
    ]) {
      await db.organization.create({
        data: { id: orgId, name, country: "United Kingdom", verificationStatus: "VERIFIED", verifiedAt: new Date() },
      });
    }

    for (const [userId, email, orgId] of [
      [ids.userA, `${ids.userA}@example.com`, ids.orgA],
      [ids.userB, `${ids.userB}@example.com`, ids.orgB],
    ]) {
      await db.user.create({
        data: {
          id: userId,
          email,
          name: "Isolation test user",
          passwordHash: "not-used-by-this-test",
          organizationId: orgId,
          roles: { create: [{ roleId: partnerRole.id }] },
        },
      });
    }

    for (const [projectId, orgId, reference] of [
      [ids.projectA, ids.orgA, `ISO-A-${suffix}`],
      [ids.projectB, ids.orgB, `ISO-B-${suffix}`],
    ]) {
      await db.oEMProject.create({
        data: {
          id: projectId,
          reference,
          organizationId: orgId,
          createdById: orgId === ids.orgA ? ids.userA : ids.userB,
          category: "Private label",
          services: JSON.stringify(["Stick production"]),
          targetJurisdiction: "United Kingdom",
          status: "SUBMITTED",
        },
      });
    }

    await db.document.create({
      data: {
        id: ids.grantedDoc,
        title: `Isolation test partner document ${suffix}`,
        category: "Technical",
        accessLevel: "PARTNER",
        isApproved: true,
        grants: { create: [{ organizationId: ids.orgA, grantedById: ids.userA }] },
        versions: {
          create: {
            version: 1,
            fileName: "isolation.txt",
            mimeType: "text/plain",
            sizeBytes: 1,
            storageKey: "isolation/test.txt",
          },
        },
      },
    });
    await db.document.create({
      data: {
        id: ids.internalDoc,
        title: `Isolation test internal document ${suffix}`,
        category: "Internal",
        accessLevel: "INTERNAL",
        isApproved: true,
      },
    });
    ready = true;
  } catch (error) {
    throw new Error(
      `The tenant isolation test needs a database with the schema. Run "npm run db:push" first. Original error: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
});

afterAll(async () => {
  if (ready) {
    await db.projectMilestone.deleteMany({ where: { projectId: { in: [ids.projectA, ids.projectB] } } });
    await db.oEMProject.deleteMany({ where: { id: { in: [ids.projectA, ids.projectB] } } });
    await db.documentAccessGrant.deleteMany({ where: { documentId: { in: [ids.grantedDoc, ids.internalDoc] } } });
    await db.documentVersion.deleteMany({ where: { documentId: { in: [ids.grantedDoc, ids.internalDoc] } } });
    await db.document.deleteMany({ where: { id: { in: [ids.grantedDoc, ids.internalDoc] } } });
    await db.userRole.deleteMany({ where: { userId: { in: [ids.userA, ids.userB] } } });
    await db.user.deleteMany({ where: { id: { in: [ids.userA, ids.userB] } } });
    await db.organization.deleteMany({ where: { id: { in: [ids.orgA, ids.orgB] } } });
  }
  await db.$disconnect();
});

describe("organization isolation", () => {
  it("returns a company's own project and nothing from the other company", async () => {
    const own = await projectForOrganization(ids.projectA, ids.orgA);
    expect(own?.id).toBe(ids.projectA);

    const other = await projectForOrganization(ids.projectA, ids.orgB);
    expect(other).toBeNull();

    const list = await projectsForOrganization(ids.orgA);
    expect(list.map((project) => project.id)).toContain(ids.projectA);
    expect(list.map((project) => project.id)).not.toContain(ids.projectB);
  });

  it("hides a partner-only document that is granted to another company", async () => {
    const own = await documentForOrganization(ids.grantedDoc, ids.orgA);
    expect(own?.id).toBe(ids.grantedDoc);

    const other = await documentForOrganization(ids.grantedDoc, ids.orgB);
    expect(other).toBeNull();

    const listB = await documentsForOrganization(ids.orgB);
    expect(listB.map((document) => document.id)).not.toContain(ids.grantedDoc);
  });

  it("never returns an internal document to a partner", async () => {
    const own = await documentForOrganization(ids.internalDoc, ids.orgA);
    expect(own).toBeNull();

    const listA = await documentsForOrganization(ids.orgA);
    expect(listA.map((document) => document.id)).not.toContain(ids.internalDoc);
  });
});
