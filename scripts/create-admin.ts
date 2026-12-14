/**
 * Creates the first real administrator on an empty database.
 * Usage: npx tsx scripts/create-admin.ts you@koken-inc.cn "Your Name"
 * Prints a one-time password. Change it after the first sign-in.
 */
import crypto from "crypto";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

async function main() {
  const [email, name] = process.argv.slice(2);
  if (!email || !name) {
    console.error("Usage: npx tsx scripts/create-admin.ts email \"Full Name\"");
    process.exit(1);
  }
  const exists = await db.user.findUnique({ where: { email: email.toLowerCase() } });
  if (exists) {
    console.error("A user with this email already exists.");
    process.exit(1);
  }

  const role = await db.role.upsert({ where: { key: "SUPER_ADMIN" }, update: {}, create: { key: "SUPER_ADMIN", label: "Super admin" } });
  const org =
    (await db.organization.findFirst({ where: { name: "KOKEN International FZ-LLC" } })) ??
    (await db.organization.create({
      data: { name: "KOKEN International FZ-LLC", country: "United Arab Emirates", verificationStatus: "VERIFIED", verifiedAt: new Date() },
    }));

  const password = crypto.randomBytes(9).toString("base64url");
  await db.user.create({
    data: {
      email: email.toLowerCase(),
      name,
      passwordHash: await bcrypt.hash(password, 12),
      organizationId: org.id,
      roles: { create: [{ roleId: role.id }] },
    },
  });

  console.log(`Super admin created: ${email}`);
  console.log(`One-time password: ${password}`);
  console.log("Sign in at /partner/login and change it immediately.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
