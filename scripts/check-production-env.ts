/**
 * Production preflight. Run before a deploy, on the production server:
 *   npx tsx scripts/check-production-env.ts
 * It stops with exit code 1 when a live site would be unsafe: weak session secret, demo logins
 * switched on, or demo accounts still in the database.
 */
import { PrismaClient } from "@prisma/client";
import { demoLoginsAllowed, isDemoEmail } from "../src/lib/demo-accounts";

const db = new PrismaClient();
const problems: string[] = [];

async function main() {
  const secret = process.env.AUTH_SECRET ?? "";
  if (secret.trim().length < 32) problems.push("AUTH_SECRET is not set, or it is shorter than 32 characters.");
  if (!process.env.DATABASE_URL) problems.push("DATABASE_URL is not set.");
  if (demoLoginsAllowed()) problems.push("Demo logins are still allowed. Unset ALLOW_DEMO_LOGINS and run with NODE_ENV=production.");
  if (process.env.STORAGE_DIR && process.env.STORAGE_DIR.includes("public")) problems.push("STORAGE_DIR points inside public/. Uploaded documents must not be served as static files.");

  const users = await db.user.findMany({ select: { email: true } });
  const demoUsers = users.filter((user) => isDemoEmail(user.email));
  if (demoUsers.length > 0) {
    problems.push(`${demoUsers.length} demo account(s) are in the database: ${demoUsers.map((user) => user.email).join(", ")}. Delete them before launch.`);
  }
  const demoOrganizations = await db.organization.count({ where: { OR: [{ name: { startsWith: "DEMO" } }, { registrationNumber: { startsWith: "DEMO" } }] } });
  if (demoOrganizations > 0) problems.push(`${demoOrganizations} DEMO organization record(s) are in the database. Delete them before launch.`);

  if (problems.length === 0) {
    console.log("Production preflight passed.");
    return;
  }
  console.error("Production preflight failed:");
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exitCode = 1;
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
