"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { capabilitySchema, knowledgeSchema } from "@/lib/validation";
import { logAudit } from "@/lib/audit";
import { saveUpload } from "@/lib/storage";
import { can } from "@/lib/rbac";

const back = (path: string, message: string) => `${path}?error=${encodeURIComponent(message)}`;

export async function reviewOrganizationAction(formData: FormData) {
  const user = await requirePermission("manage_organizations");
  const id = String(formData.get("organizationId") || "");
  const decision = String(formData.get("decision") || "");
  const note = String(formData.get("note") || "").trim();
  if (!["VERIFIED", "REJECTED", "SUSPENDED", "UNDER_REVIEW"].includes(decision)) redirect(back("/partner/admin", "Unknown decision."));

  const organization = await db.organization.findUnique({ where: { id } });
  if (!organization) redirect(back("/partner/admin", "Organization not found."));

  await db.organization.update({
    where: { id },
    data: { verificationStatus: decision, verificationNote: note || organization.verificationNote, verifiedAt: decision === "VERIFIED" ? new Date() : null },
  });
  await logAudit({ actorId: user.id, actorRole: user.roles.join(","), action: `organization.${decision.toLowerCase()}`, entity: "Organization", entityId: id, organizationId: id, meta: { note } });
  redirect("/partner/admin?done=1");
}

export async function createCapabilityAction(formData: FormData) {
  const user = await requirePermission("approve_capabilities");
  const parsed = capabilitySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(back("/partner/admin/content", parsed.error.issues[0]?.message ?? "Check the capability."));

  const capability = await db.manufacturingCapability.create({ data: { ...parsed.data, applicableStandards: parsed.data.applicableStandards || null, documentNote: parsed.data.documentNote || null } });
  await logAudit({ actorId: user.id, action: "capability.created", entity: "ManufacturingCapability", entityId: capability.id });
  redirect("/partner/admin/content?saved=1");
}

export async function decideCapabilityAction(formData: FormData) {
  const user = await requirePermission("approve_capabilities");
  const id = String(formData.get("capabilityId") || "");
  const decision = String(formData.get("decision") || "");
  if (!["APPROVED", "ARCHIVED", "DRAFT"].includes(decision)) redirect(back("/partner/admin/content", "Unknown decision."));

  await db.manufacturingCapability.update({
    where: { id },
    data: {
      verificationStatus: decision,
      isPublished: decision === "APPROVED",
      reviewedById: user.id,
      reviewedAt: new Date(),
      lastReviewAt: decision === "APPROVED" ? new Date() : undefined,
    },
  });
  await logAudit({ actorId: user.id, action: `capability.${decision.toLowerCase()}`, entity: "ManufacturingCapability", entityId: id });
  redirect("/partner/admin/content?done=1");
}

export async function createCompatibilityRecordAction(formData: FormData) {
  const user = await requirePermission("approve_compatibility");
  const manufacturer = String(formData.get("manufacturer") || "").trim();
  const model = String(formData.get("model") || "").trim();
  const stickType = String(formData.get("stickType") || "").trim();
  const status = String(formData.get("status") || "");
  const stickLength = Number(formData.get("stickLengthMm") || 0);
  const tolerance = Number(formData.get("toleranceMm") || 0);
  const limitations = String(formData.get("limitations") || "").trim();
  const evidenceTitle = String(formData.get("evidenceTitle") || "").trim();
  const evidenceRef = String(formData.get("evidenceRef") || "").trim();

  if (!manufacturer || !model || !stickType) redirect(back("/partner/admin/content", "Manufacturer, model and stick type are required."));
  if (!["COMPATIBLE", "INCOMPATIBLE"].includes(status)) redirect(back("/partner/admin/content", "Choose compatible or incompatible."));
  if (!evidenceTitle) redirect(back("/partner/admin/content", "An evidence document title is required. Without evidence no compatible answer is given."));

  const device = await db.deviceModel.upsert({
    where: { manufacturer_model: { manufacturer, model } },
    update: {},
    create: { manufacturer, model },
  });
  const record = await db.compatibilityRecord.create({
    data: {
      deviceId: device.id,
      stickType,
      status,
      stickLengthMm: stickLength || null,
      toleranceMm: Number.isFinite(tolerance) ? tolerance : null,
      limitations: limitations || null,
      approvedAt: new Date(),
      approvedById: user.id,
      lastValidatedAt: new Date(),
      evidence: { create: [{ title: evidenceTitle, reference: evidenceRef || null, approved: true }] },
    },
  });
  await logAudit({ actorId: user.id, action: "compatibility_record.approved", entity: "CompatibilityRecord", entityId: record.id, meta: { manufacturer, model, status } });
  redirect("/partner/admin/content?done=1");
}

export async function createKnowledgeAction(formData: FormData) {
  const user = await requirePermission("manage_knowledge");
  const parsed = knowledgeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(back("/partner/admin/content", parsed.error.issues[0]?.message ?? "Check the knowledge entry."));

  const source = await db.knowledgeSource.create({
    data: { ...parsed.data, sourceRef: parsed.data.sourceRef || null, approved: true, approvedById: user.id, approvedAt: new Date() },
  });
  await logAudit({ actorId: user.id, action: "knowledge.approved", entity: "KnowledgeSource", entityId: source.id });
  redirect("/partner/admin/content?done=1");
}

export async function uploadDocumentAction(formData: FormData) {
  const user = await requirePermission("upload_documents");
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) redirect(back("/partner/admin/content", "Choose a file to upload."));

  const title = String(formData.get("title") || "").trim();
  const category = String(formData.get("category") || "Technical").trim();
  const accessLevel = String(formData.get("accessLevel") || "VERIFIED");
  if (!title) redirect(back("/partner/admin/content", "A document title is required."));
  if (!["PUBLIC", "VERIFIED", "PARTNER", "INTERNAL"].includes(accessLevel)) redirect(back("/partner/admin/content", "Unknown access level."));

  try {
    const stored = await saveUpload(file as File);
    const document = await db.document.create({
      data: {
        title,
        category,
        accessLevel,
        isApproved: can(user.roles, "approve_documents"),
        versions: {
          create: {
            version: 1,
            fileName: stored.fileName,
            mimeType: stored.mimeType,
            sizeBytes: stored.sizeBytes,
            storageKey: stored.storageKey,
            checksum: stored.checksum,
            uploadedById: user.id,
            approvedById: can(user.roles, "approve_documents") ? user.id : null,
            approvedAt: can(user.roles, "approve_documents") ? new Date() : null,
          },
        },
      },
    });
    await logAudit({ actorId: user.id, action: "document.uploaded", entity: "Document", entityId: document.id, meta: { accessLevel } });
  } catch (error) {
    redirect(back("/partner/admin/content", error instanceof Error ? error.message : "Upload failed."));
  }
  redirect("/partner/admin/content?done=1");
}

export async function approveDocumentAction(formData: FormData) {
  const user = await requirePermission("approve_documents");
  const id = String(formData.get("documentId") || "");
  const document = await db.document.findUnique({ where: { id }, include: { versions: { orderBy: { version: "desc" }, take: 1 } } });
  if (!document) redirect(back("/partner/admin/content", "Document not found."));

  await db.document.update({ where: { id }, data: { isApproved: !document.isApproved } });
  if (document.versions[0]) {
    await db.documentVersion.update({ where: { id: document.versions[0].id }, data: { approvedById: user.id, approvedAt: new Date() } });
  }
  await logAudit({ actorId: user.id, action: document.isApproved ? "document.unapproved" : "document.approved", entity: "Document", entityId: id });
  redirect("/partner/admin/content?done=1");
}

export async function setCapacityConfigAction(formData: FormData) {
  const user = await requirePermission("configure_capacity");
  const numbers = {
    lines: Number(formData.get("lines")),
    unitsPerLinePerDay: Number(formData.get("unitsPerLinePerDay")),
    efficiencyPct: Number(formData.get("efficiencyPct")),
    workingDaysPerWeek: Number(formData.get("workingDaysPerWeek")),
    maintenanceDays: Number(formData.get("maintenanceDays")),
    inspectionDays: Number(formData.get("inspectionDays")),
  };
  const name = String(formData.get("name") || "").trim();
  if (!name) redirect(back("/partner/admin", "Give the configuration a name."));
  if (Object.values(numbers).some((value) => !Number.isFinite(value))) redirect(back("/partner/admin", "All figures must be numbers."));

  await db.capacityConfiguration.updateMany({ data: { isActive: false } });
  await db.capacityConfiguration.create({ data: { ...numbers, name, isActive: true, updatedById: user.id } });
  await logAudit({ actorId: user.id, action: "capacity_config.activated", entity: "CapacityConfiguration", meta: numbers });
  redirect("/partner/admin?done=1");
}

export async function setProjectStatusAction(formData: FormData) {
  const user = await requirePermission("manage_projects");
  const id = String(formData.get("projectId") || "");
  const status = String(formData.get("status") || "");
  const allowed = ["SUBMITTED", "BUSINESS_VERIFICATION", "TECHNICAL_REVIEW", "COMPLIANCE_REVIEW", "COMMERCIAL_REVIEW", "APPROVED", "CLOSED"];
  if (!allowed.includes(status)) redirect(back("/partner/admin/work", "Unknown status."));

  const project = await db.oEMProject.update({ where: { id }, data: { status } });
  await db.projectMilestone.create({ data: { projectId: id, title: `Moved to ${status.replaceAll("_", " ").toLowerCase()}`, status: "DONE", completedAt: new Date() } });
  await db.notification.create({ data: { userId: project.createdById, title: "Project status changed", body: `Project ${project.reference} moved to ${status.replaceAll("_", " ").toLowerCase()}.`, link: `/partner/portal/projects/${project.id}` } });
  await logAudit({ actorId: user.id, action: "project.status_changed", entity: "OEMProject", entityId: id, organizationId: project.organizationId, meta: { status } });
  redirect("/partner/admin/work?done=1");
}

export async function answerInquiryAction(formData: FormData) {
  const user = await requirePermission("manage_inquiries");
  const id = String(formData.get("inquiryId") || "");
  const answer = String(formData.get("answer") || "").trim();
  const assigneeId = String(formData.get("assignedToId") || "");

  if (answer.length < 2) redirect(back("/partner/admin/work", "Write an answer before closing the inquiry."));

  const inquiry = await db.inquiry.update({
    where: { id },
    data: { answer, answeredAt: new Date(), status: "ANSWERED", assignedToId: assigneeId || null },
  });
  if (assigneeId) {
    await db.inquiryAssignment.create({ data: { inquiryId: id, assignedToId: assigneeId, assignedById: user.id, note: "Assigned while answering" } });
  }
  await db.notification.create({
    data: { userId: inquiry.createdById, title: "Inquiry answered", body: inquiry.subject, link: "/partner/portal/inquiries" },
  });
  await logAudit({ actorId: user.id, action: "inquiry.answered", entity: "Inquiry", entityId: id, organizationId: inquiry.organizationId });
  redirect("/partner/admin/work?done=1");
}
