import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser, isVerified } from "@/lib/auth";
import { isStaff } from "@/lib/rbac";
import { askSchema } from "@/lib/validation";
import { askAssistant, sanitize } from "@/lib/ai";
import { rateLimit } from "@/lib/ratelimit";

// POST /api/partner/ai — retrieval-augmented answer over approved knowledge only.
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: "Sign in first." }, { status: 401 });
  if (!isVerified(user) && !isStaff(user.roles)) return NextResponse.json({ message: "Business verification is required." }, { status: 403 });
  if (!user.organizationId) return NextResponse.json({ message: "No company on this account." }, { status: 403 });

  const limit = rateLimit(`ai:${user.id}`, 30, 60 * 60 * 1000);
  if (!limit.ok) return NextResponse.json({ message: "Hourly question limit reached. Try again later or contact the team." }, { status: 429 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Send a JSON body." }, { status: 400 });
  }
  const parsed = askSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ message: parsed.error.issues[0]?.message ?? "Check the question." }, { status: 400 });

  const accessLevels = isStaff(user.roles) ? ["PUBLIC", "VERIFIED", "PARTNER", "INTERNAL"] : ["PUBLIC", "VERIFIED", "PARTNER"];
  const answer = await askAssistant({
    question: parsed.data.question,
    accessLevels,
    organizationId: user.organizationId,
    userId: user.id,
  });

  // Persist the exchange with its citations. A conversation always belongs to one organization.
  let conversationId = parsed.data.conversationId || "";
  if (conversationId) {
    const existing = await db.aIConversation.findFirst({ where: { id: conversationId, organizationId: user.organizationId } });
    if (!existing) conversationId = "";
  }
  if (!conversationId) {
    const created = await db.aIConversation.create({
      data: { organizationId: user.organizationId, userId: user.id, title: sanitize(parsed.data.question, 80) },
    });
    conversationId = created.id;
  }
  await db.aIMessage.create({ data: { conversationId, role: "user", content: sanitize(parsed.data.question), userId: user.id } });
  await db.aIMessage.create({
    data: {
      conversationId,
      role: "assistant",
      content: answer.answer,
      citations: JSON.stringify(answer.citations),
      confidence: answer.confidence,
      escalated: answer.escalated,
    },
  });

  return NextResponse.json({
    conversationId,
    answer: answer.answer,
    citations: answer.citations,
    confidence: answer.confidence,
    escalated: answer.escalated,
    mode: answer.mode,
  });
}
