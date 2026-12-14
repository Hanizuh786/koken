import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser, isVerified } from "@/lib/auth";
import { isStaff } from "@/lib/rbac";
import { capacitySchema } from "@/lib/validation";
import { estimateCapacity, CapacityError } from "@/lib/capacity";
import { rateLimit } from "@/lib/ratelimit";
import { logAudit } from "@/lib/audit";

// POST /api/partner/capacity — deterministic estimate from the active administrator configuration.
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: "Sign in first." }, { status: 401 });
  if (!isVerified(user) && !isStaff(user.roles)) return NextResponse.json({ message: "Business verification is required." }, { status: 403 });
  if (!user.organizationId) return NextResponse.json({ message: "No company on this account." }, { status: 403 });

  const limit = rateLimit(`capacity:${user.id}`, 30, 60 * 60 * 1000);
  if (!limit.ok) return NextResponse.json({ message: "Too many estimates. Try again later." }, { status: 429 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Send a JSON body." }, { status: 400 });
  }
  const parsed = capacitySchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ message: parsed.error.issues[0]?.message ?? "Check the fields." }, { status: 400 });

  const config = await db.capacityConfiguration.findFirst({ where: { isActive: true }, orderBy: { updatedAt: "desc" } });
  if (!config) return NextResponse.json({ message: "No active factory configuration is set." }, { status: 409 });

  try {
    const start = parsed.data.startDate ? new Date(parsed.data.startDate) : null;
    const result = estimateCapacity(
      {
        lines: config.lines,
        unitsPerLinePerDay: config.unitsPerLinePerDay,
        efficiencyPct: config.efficiencyPct,
        workingDaysPerWeek: config.workingDaysPerWeek,
        maintenanceDays: config.maintenanceDays,
        inspectionDays: config.inspectionDays,
      },
      parsed.data.volume,
      start && !Number.isNaN(start.getTime()) ? start : null,
    );

    await db.capacityEstimate.create({
      data: {
        organizationId: user.organizationId,
        configurationId: config.id,
        volume: parsed.data.volume,
        productionDays: result.productionDays,
        calendarDays: result.calendarDays,
        utilizationPct: result.utilizationPct,
        assumptions: JSON.stringify(result.assumptions),
      },
    });
    await logAudit({
      actorId: user.id,
      action: "capacity.estimated",
      entity: "CapacityEstimate",
      organizationId: user.organizationId,
      meta: { volume: parsed.data.volume, config: config.name },
    });

    return NextResponse.json({
      estimate: {
        productionDays: result.productionDays,
        calendarDays: result.calendarDays,
        dailyCapacity: result.dailyCapacity,
        utilizationPct: result.utilizationPct,
        earliestStart: result.earliestStart ? result.earliestStart.toISOString() : null,
        earliestEnd: result.earliestEnd ? result.earliestEnd.toISOString() : null,
        assumptions: result.assumptions,
      },
    });
  } catch (error) {
    if (error instanceof CapacityError) return NextResponse.json({ message: error.message }, { status: 400 });
    console.error("[capacity] estimate failed", error);
    return NextResponse.json({ message: "The estimate could not run." }, { status: 500 });
  }
}
