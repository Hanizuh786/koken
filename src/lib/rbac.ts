// Roles, permissions and the least-privilege map. Server code must call can() before every
// staff action; client code only uses this for hiding links.

export const ROLES = {
  SUPER_ADMIN: "SUPER_ADMIN",
  COMPLIANCE_MANAGER: "COMPLIANCE_MANAGER",
  ENGINEERING_MANAGER: "ENGINEERING_MANAGER",
  SALES_MANAGER: "SALES_MANAGER",
  QUALITY_MANAGER: "QUALITY_MANAGER",
  ACCOUNT_MANAGER: "ACCOUNT_MANAGER",
  VERIFIED_PARTNER: "VERIFIED_PARTNER",
} as const;

export type RoleKey = (typeof ROLES)[keyof typeof ROLES];

export const PERMISSIONS = [
  "manage_users",
  "manage_organizations",
  "approve_capabilities",
  "approve_compatibility",
  "upload_documents",
  "approve_documents",
  "manage_knowledge",
  "manage_projects",
  "manage_inquiries",
  "configure_capacity",
  "view_analytics",
  "view_internal_documents",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const MAP: Record<RoleKey, Permission[]> = {
  SUPER_ADMIN: [...PERMISSIONS],
  COMPLIANCE_MANAGER: ["manage_organizations", "approve_documents", "manage_knowledge", "view_analytics", "view_internal_documents"],
  ENGINEERING_MANAGER: ["approve_capabilities", "approve_compatibility", "configure_capacity", "manage_projects", "view_internal_documents"],
  QUALITY_MANAGER: ["approve_documents", "upload_documents", "manage_knowledge", "view_internal_documents"],
  SALES_MANAGER: ["manage_inquiries", "manage_projects", "view_analytics", "view_internal_documents"],
  ACCOUNT_MANAGER: ["manage_inquiries", "view_internal_documents"],
  VERIFIED_PARTNER: [],
};

export function can(roles: string[], permission: Permission): boolean {
  return roles.some((role) => (MAP[role as RoleKey] ?? []).includes(permission));
}

export function isStaff(roles: string[]): boolean {
  return roles.some((role) => role !== ROLES.VERIFIED_PARTNER && Boolean(MAP[role as RoleKey]));
}

export const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: "Super admin",
  COMPLIANCE_MANAGER: "Compliance manager",
  ENGINEERING_MANAGER: "Engineering manager",
  SALES_MANAGER: "Sales manager",
  QUALITY_MANAGER: "Quality manager",
  ACCOUNT_MANAGER: "Account manager",
  VERIFIED_PARTNER: "Verified partner",
};

// Statuses used across projects and organizations. Kept here so UI and API agree.
export const PROJECT_STATUSES = [
  "DRAFT",
  "SUBMITTED",
  "BUSINESS_VERIFICATION",
  "TECHNICAL_REVIEW",
  "COMPLIANCE_REVIEW",
  "COMMERCIAL_REVIEW",
  "APPROVED",
  "CLOSED",
] as const;

export const PROJECT_STATUS_LABELS: Record<string, string> = {
  DRAFT: "Draft",
  SUBMITTED: "Submitted",
  BUSINESS_VERIFICATION: "Business verification",
  TECHNICAL_REVIEW: "Technical review",
  COMPLIANCE_REVIEW: "Compliance review",
  COMMERCIAL_REVIEW: "Commercial review",
  APPROVED: "Approved for discussion",
  CLOSED: "Closed",
};

export const ORG_STATUS_LABELS: Record<string, string> = {
  PENDING: "Pending",
  UNDER_REVIEW: "Under review",
  VERIFIED: "Verified",
  REJECTED: "Rejected",
  SUSPENDED: "Suspended",
};
