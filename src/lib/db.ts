import { PrismaClient } from "@prisma/client";

// One client per process. Next.js reloads modules in development, so the global cache stops
// a new connection pool on every change. See https://pris.ly/d/help/next-js-best-practices.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
