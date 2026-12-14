"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireVerifiedUser } from "@/lib/auth";
import { inquirySchema, meetingSchema, projectSchema } from "@/lib/validation";
import { logAudit } from "@/lib/audit";
import { pushToCrm } from "@/lib/crm";
import { formObject } from "@/lib/validation";

const back = (path: string, message: string) => `${path}?error=${encodeURIComponent(message)}`;

async function reference(): Promise<string> {
  const year = new Date().getFullYear();
  const count = await db.oEMProject.count();
  return `KOKEN-${year}-${String(count + 1).padStart(4, "0")}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

function readProject(formData: FormData) {
  const raw = formObject(formData);
  raw.services = formData.getAll("services").map(String);
  return projectSchema.safeParse(raw);
}

/** Creates or updates a draft. Returns the project id, or a redirect on failure. */
export async function saveProjectDraftAction(formData: FormData) {
  const user = await requireVerifiedUser();
  if (!user.organizationId) redirect(back("/partner/portal/projects/new", "No company on this account."));
  const parsed = readProject(formData);
  if (!parsed.success) redirect(back("/partner/portal/projects/new", parsed.error.issues[0]?.message ?? "Check the brief."));

  const id = String(formData.get("projectId") || "");
  const data = {
    category: parsed.data.category,
    services: JSON.stringify(parsed.data.services),
    targetJurisdiction: parsed.data.targetJurisdiction,
    estimatedAnnualVolume: parsed.data.estimatedAnnualVolume ?? null,
    timeline: parsed.data.timeline || null,
    regulatoryNotes: parsed.data.regulatoryNotes || null,
    contactName: parsed.data.contactName,
    contactRole: parsed.data.contactRole || null,
    notes: parsed.data.notes || null,
  };

  if (id) {
    // Tenant check: the project must belong to the caller's organization and still be a draft.
    const existing = await db.oEMProject.findFirst({ where: { id, organizationId: user.organizationId } });
    if (!existing || existing.status !== "DRAFT") redirect(back("/partner/portal/projects", "That project cannot be edited."));
    await db.oEMProject.update({ where: { id }, data });
    redirect(`/partner/portal/projects/${id}?saved=1`);
  }

  const project = await db.oEMProject.create({
    data: { ...data, reference: await reference(), organizationId: user.organizationId, createdById: user.id, status: "DRAFT" },
  });
  await logAudit({ actorId: user.id, action: "project.draft_created", entity: "OEMProject", entityId: project.id, organizationId: user.organizationId });
  redirect(`/partner/portal/projects/${project.id}?saved=1`);
}

export async function submitProjectAction(formData: FormData) {
  const user = await requireVerifiedUser();
  if (!user.organizationId) redirect(back("/partner/portal/projects/new", "No company on this account."));
  const parsed = readProject(formData);
  if (!parsed.success) redirect(back("/partner/portal/projects/new", parsed.error.issues[0]?.message ?? "Check the brief."));

  const id = String(formData.get("projectId") || "");
  const data = {
    category: parsed.data.category,
    services: JSON.stringify(parsed.data.services),
    targetJurisdiction: parsed.data.targetJurisdiction,
    estimatedAnnualVolume: parsed.data.estimatedAnnualVolume ?? null,
    timeline: parsed.data.timeline || null,
    regulatoryNotes: parsed.data.regulatoryNotes || null,
    contactName: parsed.data.contactName,
    contactRole: parsed.data.contactRole || null,
    notes: parsed.data.notes || null,
    status: "SUBMITTED",
    submittedAt: new Date(),
  };

  let projectId = id;
  if (id) {
    const existing = await db.oEMProject.findFirst({ where: { id, organizationId: user.organizationId } });
    if (!existing || existing.status !== "DRAFT") redirect(back("/partner/portal/projects", "That project cannot be submitted."));
    await db.oEMProject.update({ where: { id }, data });
  } else {
    const created = await db.oEMProject.create({
      data: { ...data, reference: await reference(), organizationId: user.organizationId, createdById: user.id },
    });
    projectId = created.id;
  }

  await db.projectMilestone.createMany({
    data: [
      { projectId, title: "Brief received", status: "DONE", completedAt: new Date() },
      { projectId, title: "Business verification", status: "IN_PROGRESS" },
      { projectId, title: "Technical review", status: "PENDING" },
      { projectId, title: "Compliance review", status: "PENDING" },
      { projectId, title: "Commercial review", status: "PENDING" },
    ],
  });
  await db.notification.create({
    data: { userId: user.id, title: "Project submitted", body: "Your OEM brief is in the review queue.", link: `/partner/portal/projects/${projectId}` },
  });
  await logAudit({ actorId: user.id, action: "project.submitted", entity: "OEMProject", entityId: projectId, organizationId: user.organizationId });
  redirect(`/partner/portal/projects/${projectId}?submitted=1`);
}

export async function createInquiryAction(formData: FormData) {
  const user = await requireVerifiedUser();
  if (!user.organizationId) redirect(back("/partner/portal/inquiries", "No company on this account."));
  const parsed = inquirySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(back("/partner/portal/inquiries", parsed.error.issues[0]?.message ?? "Check the form."));

  const inquiry = await db.inquiry.create({
    data: { ...parsed.data, organizationId: user.organizationId, createdById: user.id },
  });
  await pushToCrm({
    organizationId: user.organizationId,
    organizationName: user.organization?.name ?? "",
    country: user.organization?.country ?? "",
    subject: inquiry.subject,
    category: inquiry.category,
    inquiryId: inquiry.id,
    createdAt: inquiry.createdAt,
  });
  await logAudit({ actorId: user.id, action: "inquiry.created", entity: "Inquiry", entityId: inquiry.id, organizationId: user.organizationId });
  redirect("/partner/portal/inquiries?sent=1");
}

export async function requestMeetingAction(formData: FormData) {
  const user = await requireVerifiedUser();
  if (!user.organizationId) redirect(back("/partner/portal/inquiries", "No company on this account."));
  const parsed = meetingSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(back("/partner/portal/inquiries", parsed.error.issues[0]?.message ?? "Check the meeting request."));
  const preferredAt = new Date(parsed.data.preferredAt);
  if (Number.isNaN(preferredAt.getTime())) redirect(back("/partner/portal/inquiries", "Choose a valid date and time."));

  await db.meetingRequest.create({
    data: {
      organizationId: user.organizationId,
      requestedById: user.id,
      inquiryId: parsed.data.inquiryId || null,
      preferredAt,
      durationMins: parsed.data.durationMins,
      mode: parsed.data.mode,
    },
  });
  await logAudit({ actorId: user.id, action: "meeting.requested", entity: "MeetingRequest", organizationId: user.organizationId });
  redirect("/partner/portal/inquiries?meeting=1");
}

/** AI answers are stored with their citations so every answer can be reviewed later. */
export async function saveAssistantExchange(input: { userId: string; organizationId: string; question: string; answer: string; citations: unknown; confidence: number; escalated: boolean; conversationId?: string }) {
  let conversationId = input.conversationId;
  if (!conversationId) {
    const conversation = await db.aIConversation.create({
      data: { organizationId: input.organizationId, userId: input.userId, title: input.question.slice(0, 80) },
    });
    conversationId = conversation.id;
  }
  await db.aIMessage.create({
    data: { conversationId, role: "user", content: input.question, userId: input.userId },
  });
  await db.aIMessage.create({
    data: {
      conversationId,
      role: "assistant",
      content: input.answer,
      citations: JSON.stringify(input.citations),
      confidence: input.confidence,
      escalated: input.escalated,
    },
  });
  return conversationId;
}
