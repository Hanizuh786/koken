import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser, isVerified } from "@/lib/auth";
import { can, isStaff } from "@/lib/rbac";
import { documentForOrganization } from "@/lib/tenant";
import { readUpload } from "@/lib/storage";
import { logAudit } from "@/lib/audit";

// GET /api/partner/documents/:id/download
// Re-checks the access level on the server. The client never states its organization: a partner
// query is scoped to the organization on the session, so another company's document is not found.
export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: "Sign in first." }, { status: 401 });

  const staff = isStaff(user.roles);
  if (staff && !can(user.roles, "view_internal_documents")) {
    return NextResponse.json({ message: "You do not have access to this document." }, { status: 403 });
  }

  const document = staff
    ? await db.document.findFirst({
        where: { id: params.id, isApproved: true },
        include: { versions: { orderBy: { version: "desc" }, take: 1 }, grants: true },
      })
    : user.organizationId
      ? await documentForOrganization(params.id, user.organizationId)
      : null;

  if (!document) {
    await logAudit({ actorId: user.id, action: "document.denied", entity: "Document", entityId: params.id, organizationId: user.organizationId });
    return NextResponse.json({ message: "Document not found." }, { status: 404 });
  }

  if (!staff && !isVerified(user)) {
    await logAudit({ actorId: user.id, action: "document.denied", entity: "Document", entityId: document.id, organizationId: user.organizationId });
    return NextResponse.json({ message: "Business verification is required." }, { status: 403 });
  }

  const latest = document.versions[0];
  if (!latest) return NextResponse.json({ message: "This document has no file." }, { status: 404 });

  try {
    const bytes = await readUpload(latest.storageKey);
    await db.documentDownload.create({
      data: { versionId: latest.id, documentId: document.id, userId: user.id, organizationId: user.organizationId },
    });
    await logAudit({ actorId: user.id, action: "document.downloaded", entity: "Document", entityId: document.id, organizationId: user.organizationId });

    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": latest.mimeType,
        "Content-Disposition": `attachment; filename="${latest.fileName}"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("[documents] read failed", error);
    return NextResponse.json({ message: "The file could not be read." }, { status: 500 });
  }
}
