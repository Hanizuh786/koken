import { describe, expect, it } from "vitest";
import { can, isStaff } from "@/lib/rbac";

describe("role permissions", () => {
  it("gives the super admin every permission", () => {
    expect(can(["SUPER_ADMIN"], "manage_users")).toBe(true);
    expect(can(["SUPER_ADMIN"], "approve_compatibility")).toBe(true);
  });

  it("keeps an account manager out of approvals", () => {
    expect(can(["ACCOUNT_MANAGER"], "manage_inquiries")).toBe(true);
    expect(can(["ACCOUNT_MANAGER"], "approve_capabilities")).toBe(false);
    expect(can(["ACCOUNT_MANAGER"], "manage_organizations")).toBe(false);
  });

  it("does not let a quality manager approve compatibility records", () => {
    expect(can(["QUALITY_MANAGER"], "approve_documents")).toBe(true);
    expect(can(["QUALITY_MANAGER"], "approve_compatibility")).toBe(false);
  });

  it("gives a verified partner no staff permission", () => {
    expect(can(["VERIFIED_PARTNER"], "manage_projects")).toBe(false);
    expect(can(["VERIFIED_PARTNER"], "view_internal_documents")).toBe(false);
    expect(isStaff(["VERIFIED_PARTNER"])).toBe(false);
  });

  it("ignores an unknown role", () => {
    expect(can(["SOMETHING_ELSE"], "manage_users")).toBe(false);
  });

  it("treats any staff role as staff", () => {
    expect(isStaff(["SALES_MANAGER"])).toBe(true);
    expect(isStaff([])).toBe(false);
  });
});
