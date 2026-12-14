import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser, isVerified } from "@/lib/auth";
import { isStaff } from "@/lib/rbac";
import { compatCheckSchema } from "@/lib/validation";
import { decideCompatibility, OUTCOME_LABELS, type CompatRecord } from "@/lib/compat";
import { rateLimit } from "@/lib/ratelimit";
import { logAudit } from "@/lib/audit";

// POST /api/partner/compatibility — verified businesses only.
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: "Sign in first." }, { status: 401 });
  if (!isVerified(user) && !isStaff(user.roles)) {
    return NextResponse.json({ message: "Business verification is required." }, { status: 403 });
  }
  if (!user.organizationId) return NextResponse.json({ message: "No company on this account." }, { status: 403 });

  const limit = rateLimit(`compat:${user.id}`, 20, 60 * 60 * 1000);
  if (!limit.ok) return NextResponse.json({ message: "Too many checks. Try again later." }, { status: 429 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Send a JSON body." }, { status: 400 });
  }

  const parsed = compatCheckSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ message: parsed.error.issues[0]?.message ?? "Check the fields." }, { status: 400 });

  const device = await db.deviceModel.findFirst({
    where: {
      manufacturer: { equals: parsed.data.manufacturer },
      model: { equals: parsed.data.model },
    },
    include: { records: { include: { evidence: true } } },
  });

  const records: CompatRecord[] = (device?.records ?? []).map((record) => ({
    id: record.id,
    deviceManufacturer: device!.manufacturer,
    deviceModel: device!.model,
    stickType: record.stickType,
    status: record.status,
    stickLengthMm: record.stickLengthMm,
    toleranceMm: record.toleranceMm,
    limitations: record.limitations,
    approvedAt: record.approvedAt,
    lastValidatedAt: record.lastValidatedAt,
    evidence: record.evidence.map((item) => ({ title: item.title, approved: item.approved, reference: item.reference })),
  }));

  const decision = decideCompatibility(
    {
      manufacturer: parsed.data.manufacturer,
      model: parsed.data.model,
      heatingTechnology: parsed.data.heatingTechnology || null,
      stickLengthMm: parsed.data.stickLengthMm ?? null,
      diameterMm: parsed.data.diameterMm ?? null,
    },
    records,
  );

  await db.compatibilityCheck.create({
    data: {
      organizationId: user.organizationId,
      userId: user.id,
      deviceManufacturer: parsed.data.manufacturer,
      deviceModel: parsed.data.model,
      heatingTechnology: parsed.data.heatingTechnology || null,
      stickLengthMm: parsed.data.stickLengthMm ?? null,
      diameterMm: parsed.data.diameterMm ?? null,
      notes: parsed.data.notes || null,
      result: decision.result,
      reasons: JSON.stringify(decision.reasons),
      recordId: decision.recordId ?? null,
    },
  });
  await logAudit({
    actorId: user.id,
    action: "compatibility.checked",
    entity: "CompatibilityCheck",
    organizationId: user.organizationId,
    meta: { result: decision.result, device: `${parsed.data.manufacturer} ${parsed.data.model}` },
  });

  return NextResponse.json({
    result: {
      result: decision.result,
      label: OUTCOME_LABELS[decision.result],
      reasons: decision.reasons,
      evidence: decision.evidence,
      validatedAt: decision.validatedAt ? decision.validatedAt.toISOString() : null,
      limitations: decision.limitations ?? null,
    },
  });
}
