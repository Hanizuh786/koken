import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth";

// POST only: a GET sign-out can be triggered by a link on another site.
export async function POST(request: Request) {
  clearSessionCookie();
  return NextResponse.redirect(new URL("/partner", request.url), { status: 303 });
}
