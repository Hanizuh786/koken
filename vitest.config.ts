import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // The tenant isolation test talks to a real database with the schema applied.
    env: {
      DATABASE_URL: process.env.DATABASE_URL || `file:${path.resolve(__dirname, "prisma", "dev.db")}`,
    },
  },
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
});
