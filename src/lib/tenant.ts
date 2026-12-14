import type { Prisma } from "@prisma/client";
import { db } from "./db";

// Every query that returns a partner-owned record lives here, so the organization scope is in one
// place and a test can call the same code the pages call. The organization id must come from the
// session, never from a request body or a URL.

/** Document filter for a partner: approved, and at an access level this organization may read. */
export function partnerDocumentWhere(organizationId: string): Prisma.DocumentWhereInput {
  return {
    isApproved: true,
    OR: [
      { accessLevel: { in: ["PUBLIC", "VERIFIED"] } },
      { accessLevel: "PARTNER", grants: { some: { organizationId } } },
    ],
  };
}

export function projectsForOrganization(organizationId: string) {
  return db.oEMProject.findMany({ where: { organizationId }, orderBy: { updatedAt: "desc" } });
}

/** An id from another company returns null, so the page shows 404 and never confirms it exists. */
export function projectForOrganization(id: string, organizationId: string) {
  return db.oEMProject.findFirst({
    where: { id, organizationId },
    include: { milestones: { orderBy: { createdAt: "asc" } } },
  });
}

export function documentsForOrganization(organizationId: string) {
  return db.document.findMany({
    where: partnerDocumentWhere(organizationId),
    include: { versions: { orderBy: { version: "desc" }, take: 1 } },
    orderBy: { updatedAt: "desc" },
  });
}

export function documentForOrganization(id: string, organizationId: string) {
  return db.document.findFirst({
    where: { id, AND: [partnerDocumentWhere(organizationId)] },
    include: { versions: { orderBy: { version: "desc" }, take: 1 }, grants: true },
  });
}

export function inquiriesForOrganization(organizationId: string) {
  return db.inquiry.findMany({ where: { organizationId }, orderBy: { createdAt: "desc" }, include: { assignedTo: true } });
}
