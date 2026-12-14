import { NextResponse } from "next/server";
import { getCurrentUser, isVerified } from "@/lib/auth";
import { isStaff } from "@/lib/rbac";

// Returns the caller's own identity only. No organization data is accepted from the request.
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ authenticated: false }, { status: 401 });
  return NextResponse.json({
    authenticated: true,
    user: { id: user.id, name: user.name, email: user.email, roles: user.roles },
    organization: user.organization ? { name: user.organization.name, verificationStatus: user.organization.verificationStatus } : null,
    verified: isVerified(user),
    staff: isStaff(user.roles),
  });
}
