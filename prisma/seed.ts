/**
 * Development seed. EVERY record below is synthetic and labelled "DEMO".
 * It is not factory data. Replace or delete it before any real use.
 *
 * Run: npm run db:push && npm run db:seed
 * Logins are printed at the end and also listed in docs/USER_GUIDE.md.
 */
import crypto from "crypto";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { writeDevFile } from "../src/lib/storage";

const db = new PrismaClient();

// This script creates demo logins. It must never touch a live database.
function assertDevelopmentDatabase() {
  const url = process.env.DATABASE_URL ?? "";
  const problems: string[] = [];
  if (process.env.NODE_ENV === "production") problems.push("NODE_ENV is production");
  if (!url.startsWith("file:")) problems.push(`DATABASE_URL is not a local SQLite file (${url || "not set"})`);
  if (problems.length > 0) {
    console.error("Refusing to seed. This script writes demo logins and demo records only.");
    for (const problem of problems) console.error(`  - ${problem}`);
    console.error("Use scripts/create-admin.ts for a real installation.");
    process.exit(1);
  }
}

const ROLE_ROWS = [
  ["SUPER_ADMIN", "Super admin"],
  ["COMPLIANCE_MANAGER", "Compliance manager"],
  ["ENGINEERING_MANAGER", "Engineering manager"],
  ["SALES_MANAGER", "Sales manager"],
  ["QUALITY_MANAGER", "Quality manager"],
  ["ACCOUNT_MANAGER", "Account manager"],
  ["VERIFIED_PARTNER", "Verified partner"],
] as const;

async function main() {
  assertDevelopmentDatabase();

  for (const [key, label] of ROLE_ROWS) {
    await db.role.upsert({ where: { key }, update: { label }, create: { key, label } });
  }
  const role = async (key: string) => db.role.findUniqueOrThrow({ where: { key } });

  const state = await db.organization.upsert({
    where: { id: "org-koken-demo" },
    update: {},
    create: {
      id: "org-koken-demo",
      name: "KOKEN International FZ-LLC",
      registrationNumber: "DEMO-RAK-0001",
      country: "United Arab Emirates",
      website: "https://kokenstick.com",
      industry: "HNB manufacturing",
      legalContactName: "Demo contact",
      legalContactEmail: "sales@koken-inc.cn",
      verificationStatus: "VERIFIED",
      verifiedAt: new Date(),
      verificationNote: "Internal organization. Synthetic development record.",
    },
  });

  const partner = await db.organization.upsert({
    where: { id: "org-partner-demo" },
    update: {},
    create: {
      id: "org-partner-demo",
      name: "DEMO Northline Distribution Ltd",
      registrationNumber: "DEMO-UK-449821",
      country: "United Kingdom",
      website: "https://example.com",
      industry: "Distribution",
      legalContactName: "Demo buyer",
      legalContactEmail: "buyer@example.com",
      verificationStatus: "VERIFIED",
      verifiedAt: new Date(),
      verificationNote: "DEMO record created by the seed script.",
    },
  });

  const pending = await db.organization.upsert({
    where: { id: "org-partner-pending" },
    update: {},
    create: {
      id: "org-partner-pending",
      name: "DEMO Meridian Trade FZE",
      registrationNumber: "DEMO-AE-771204",
      country: "United Arab Emirates",
      industry: "Wholesale",
      legalContactName: "Demo applicant",
      legalContactEmail: "applicant@example.com",
      verificationStatus: "PENDING",
      verificationNote: "DEMO record waiting for compliance review.",
    },
  });

  // No password literal in the repository. A fixed one comes from SEED_PASSWORD; otherwise a
  // random password is made for this run and printed once below.
  const password = process.env.SEED_PASSWORD || `${crypto.randomBytes(12).toString("base64url")}aA1`;
  const hash = await bcrypt.hash(password, 12);
  const adminRole = await role("SUPER_ADMIN");
  const engineerRole = await role("ENGINEERING_MANAGER");
  const partnerRole = await role("VERIFIED_PARTNER");

  const admin = await db.user.upsert({
    where: { email: "admin@koken.local" },
    update: { passwordHash: hash },
    create: {
      email: "admin@koken.local",
      passwordHash: hash,
      name: "DEMO Super Admin",
      jobTitle: "Platform administrator",
      organizationId: state.id,
      roles: { create: [{ roleId: adminRole.id }] },
    },
  });

  await db.user.upsert({
    where: { email: "engineer@koken.local" },
    update: { passwordHash: hash },
    create: {
      email: "engineer@koken.local",
      passwordHash: hash,
      name: "DEMO Engineering Manager",
      jobTitle: "Engineering manager",
      organizationId: state.id,
      roles: { create: [{ roleId: engineerRole.id }] },
    },
  });

  const buyer = await db.user.upsert({
    where: { email: "buyer@demo.local" },
    update: { passwordHash: hash },
    create: {
      email: "buyer@demo.local",
      passwordHash: hash,
      name: "DEMO Buyer",
      jobTitle: "Procurement lead",
      organizationId: partner.id,
      roles: { create: [{ roleId: partnerRole.id }] },
    },
  });

  await db.user.upsert({
    where: { email: "applicant@demo.local" },
    update: { passwordHash: hash },
    create: {
      email: "applicant@demo.local",
      passwordHash: hash,
      name: "DEMO Applicant",
      jobTitle: "Managing director",
      organizationId: pending.id,
      roles: { create: [{ roleId: partnerRole.id }] },
    },
  });

  // Capability records: two approved demo entries and one draft, so the approval queue is visible.
  const capabilities = [
    {
      id: "cap-demo-assembly",
      name: "DEMO — Stick assembly line",
      category: "Production",
      description:
        "DEMO RECORD. Synthetic description of a stick assembly line for development only. Replace with verified factory information reviewed by engineering.",
      applicableStandards: "DEMO standard reference (not a real certificate)",
      verificationStatus: "APPROVED",
      isPublished: true,
    },
    {
      id: "cap-demo-granules",
      name: "DEMO — Granules preparation",
      category: "Process",
      description:
        "DEMO RECORD. Synthetic description of granules preparation. No claim is made here about real capacity, certification or output.",
      applicableStandards: "DEMO standard reference (not a real certificate)",
      verificationStatus: "APPROVED",
      isPublished: true,
    },
    {
      id: "cap-demo-qc",
      name: "DEMO — Inline quality inspection (draft)",
      category: "Quality",
      description: "DEMO RECORD. Draft entry that waits for engineering approval. It is not shown to partners.",
      verificationStatus: "DRAFT",
      isPublished: false,
    },
  ];

  for (const capability of capabilities) {
    await db.manufacturingCapability.upsert({
      where: { id: capability.id },
      update: { ...capability, reviewedById: admin.id, reviewedAt: new Date(), lastReviewAt: new Date() },
      create: { ...capability, reviewedById: admin.id, reviewedAt: new Date(), lastReviewAt: new Date() },
    });
  }

  // Device and approved compatibility record with approved evidence.
  const device = await db.deviceModel.upsert({
    where: { manufacturer_model: { manufacturer: "DEMO Vapor Devices", model: "X1" } },
    update: {},
    create: { manufacturer: "DEMO Vapor Devices", model: "X1", heatingTechnology: "Resistive blade" },
  });
  const otherDevice = await db.deviceModel.upsert({
    where: { manufacturer_model: { manufacturer: "DEMO Devices", model: "L2" } },
    update: {},
    create: { manufacturer: "DEMO Devices", model: "L2", heatingTechnology: "Laser" },
  });

  const existingRecord = await db.compatibilityRecord.findFirst({ where: { deviceId: device.id } });
  if (!existingRecord) {
    await db.compatibilityRecord.create({
      data: {
        deviceId: device.id,
        stickType: "Heated tobacco stick, 45 mm, DEMO specification",
        status: "COMPATIBLE",
        stickLengthMm: 45,
        toleranceMm: 0.5,
        limitations: "DEMO record. Valid only for the synthetic stick specification above.",
        approvedById: admin.id,
        approvedAt: new Date(),
        lastValidatedAt: new Date(),
        evidence: {
          create: [
            { title: "DEMO — Compatibility test report", reference: "DEMO-TR-001", issuedBy: "Demo lab", approved: true },
            { title: "DEMO — Device drawing", reference: "DEMO-DR-002", approved: true },
          ],
        },
      },
    });
    await db.compatibilityRecord.create({
      data: {
        deviceId: otherDevice.id,
        stickType: "Heated tobacco stick, 50 mm, DEMO specification",
        status: "INCOMPATIBLE",
        stickLengthMm: 50,
        limitations: "DEMO record. The device heater does not reach a validated temperature curve.",
        approvedById: admin.id,
        approvedAt: new Date(),
        lastValidatedAt: new Date(),
        evidence: { create: [{ title: "DEMO — Incompatibility finding", reference: "DEMO-TR-003", approved: true }] },
      },
    });
  }

  // Factory configuration: synthetic numbers, clearly marked.
  const configCount = await db.capacityConfiguration.count();
  if (configCount === 0) {
    await db.capacityConfiguration.create({
      data: {
        name: "DEMO configuration — not real factory data",
        lines: 2,
        unitsPerLinePerDay: 18000,
        efficiencyPct: 85,
        workingDaysPerWeek: 6,
        maintenanceDays: 1,
        inspectionDays: 2,
        isActive: true,
        updatedById: admin.id,
      },
    });
  }

  const knowledge = [
    {
      id: "kn-demo-verification",
      title: "DEMO — Business verification requirements",
      category: "Onboarding",
      content:
        "DEMO DOCUMENT. To verify a business, KOKEN asks for the company registration number, the country of registration, the legal contact and a short description of the business activity. Documents are reviewed by the compliance team.",
      sourceRef: "DEMO-POL-001",
    },
    {
      id: "kn-demo-oem",
      title: "DEMO — OEM project review steps",
      category: "OEM",
      content:
        "DEMO DOCUMENT. An OEM brief moves through five reviews: business verification, technical review, compliance review, commercial review and approval for discussion. Each step is recorded in the project timeline.",
      sourceRef: "DEMO-POL-002",
    },
    {
      id: "kn-demo-documents",
      title: "DEMO — Document access levels",
      category: "Documents",
      content:
        "DEMO DOCUMENT. Documents are classed as public, verified business, approved partner or internal. A partner sees only documents for their access level and only their own uploads.",
      sourceRef: "DEMO-POL-003",
    },
  ];
  for (const source of knowledge) {
    await db.knowledgeSource.upsert({
      where: { id: source.id },
      update: { ...source, approved: true, approvedById: admin.id, approvedAt: new Date(), accessLevel: "VERIFIED" },
      create: { ...source, approved: true, approvedById: admin.id, approvedAt: new Date(), accessLevel: "VERIFIED" },
    });
  }

  // One technical document with a real file on disk, so downloads can be tested end to end.
  const document = await db.document.upsert({
    where: { id: "doc-demo-certificate" },
    update: {},
    create: {
      id: "doc-demo-certificate",
      title: "DEMO — Quality management certificate (synthetic)",
      category: "Quality certificate",
      accessLevel: "VERIFIED",
      isApproved: true,
    },
  });
  const version = await db.documentVersion.findFirst({ where: { documentId: document.id } });
  if (!version) {
    const storageKey = "seed/demo-quality-certificate.txt";
    await writeDevFile(
      storageKey,
      "DEMO DOCUMENT — synthetic development data.\nThis file exists so the document portal can be tested. It is not a certificate.\n",
    );
    await db.documentVersion.create({
      data: {
        documentId: document.id,
        version: 1,
        fileName: "demo-quality-certificate.txt",
        mimeType: "text/plain",
        sizeBytes: 118,
        storageKey,
        uploadedById: admin.id,
        approvedById: admin.id,
        approvedAt: new Date(),
        expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      },
    });
  }

  // One project and one inquiry, so the dashboards show real rows on first load.
  const projectCount = await db.oEMProject.count();
  if (projectCount === 0) {
    const project = await db.oEMProject.create({
      data: {
        reference: "KOKEN-2026-0001",
        organizationId: partner.id,
        createdById: buyer.id,
        category: "Private label",
        services: JSON.stringify(["Stick production", "Packaging"]),
        targetJurisdiction: "United Kingdom",
        estimatedAnnualVolume: 1_200_000,
        timeline: "Q2 2027",
        contactName: "DEMO Buyer",
        contactRole: "Procurement lead",
        notes: "DEMO project created by the seed script.",
        status: "TECHNICAL_REVIEW",
        submittedAt: new Date(),
        milestones: {
          create: [
            { title: "Brief received", status: "DONE", completedAt: new Date() },
            { title: "Technical review", status: "IN_PROGRESS" },
            { title: "Compliance review", status: "PENDING" },
          ],
        },
      },
    });

    await db.inquiry.create({
      data: {
        organizationId: partner.id,
        createdById: buyer.id,
        subject: "DEMO — Stick length for a 45 mm device",
        category: "Engineering",
        message: "DEMO inquiry. Please confirm the stick length range that fits the DEMO X1 device.",
        status: "NEW",
      },
    });

    await db.oEMProject.create({
      data: {
        reference: "KOKEN-2026-0002",
        organizationId: pending.id,
        createdById: admin.id,
        category: "Bulk supply",
        services: JSON.stringify(["Tobacco sticks"]),
        targetJurisdiction: "United Arab Emirates",
        contactName: "Demo applicant",
        notes: "DEMO project from an unverified organization.",
        status: "BUSINESS_VERIFICATION",
        submittedAt: new Date(),
      },
    });

    console.log(`Created demo project ${project.reference}`);
  }

  console.log("\nSeed complete. Synthetic development data only.\n");
  console.log("Logins (password change is required before any real use):");
  console.table([
    { email: "admin@koken.local", role: "Super admin", password },
    { email: "engineer@koken.local", role: "Engineering manager", password },
    { email: "buyer@demo.local", role: "Verified partner", password },
    { email: "applicant@demo.local", role: "Unverified partner", password: `(organization ${pending.name} is PENDING)` },
  ]);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
