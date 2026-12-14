import Link from "next/link";
import { redirect } from "next/navigation";
import { loginAction } from "../actions";
import { getCurrentUser, isVerified } from "@/lib/auth";
import { isStaff } from "@/lib/rbac";
import { Field, Notice } from "@/components/hub/ui";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: { error?: string } }) {
  const user = await getCurrentUser();
  if (user) redirect(isStaff(user.roles) ? "/partner/admin" : isVerified(user) ? "/partner/portal" : "/partner/verification");

  return (
    <main className="hubAuth">
      <div className="hubAuthCard">
        <p className="eyebrow">Partner access</p>
        <h1>Sign in to the Partner Hub</h1>
        <p className="hubSmall">Use the business email on your company account. Sessions end after 8 hours of inactivity.</p>
        {searchParams.error && <Notice tone="bad">{searchParams.error}</Notice>}
        <form action={loginAction} className="hubForm">
          <Field label="Business email" name="email" type="email" required autoComplete="email" />
          <Field label="Password" name="password" type="password" required autoComplete="current-password" />
          <button type="submit" className="submitButton">Sign in</button>
        </form>
        <p className="hubSmall">
          New company? <Link href="/partner/register">Create a business account</Link>. Trouble signing in? Email{" "}
          <a href="mailto:sales@koken-inc.cn">sales@koken-inc.cn</a>.
        </p>
        <p className="hubSmall"><Link href="/">Back to kokenstick.com</Link></p>
      </div>
    </main>
  );
}
