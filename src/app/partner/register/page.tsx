import Link from "next/link";
import { redirect } from "next/navigation";
import { registerAction } from "../actions";
import { getCurrentUser } from "@/lib/auth";
import { Area, Field, Notice } from "@/components/hub/ui";

export const dynamic = "force-dynamic";

export default async function RegisterPage({ searchParams }: { searchParams: { error?: string } }) {
  const user = await getCurrentUser();
  if (user) redirect("/partner/portal");

  return (
    <main className="hubAuth">
      <div className="hubAuthCard hubAuthWide">
        <p className="eyebrow">Business registration</p>
        <h1>Create a company account</h1>
        <p className="hubSmall">
          The account belongs to a company, not a person. After you register, the compliance team reviews the business record.
          Technical tools open only when the company is verified.
        </p>
        {searchParams.error && <Notice tone="bad">{searchParams.error}</Notice>}
        <form action={registerAction} className="hubForm hubFormGrid">
          <Field label="Your name" name="name" required autoComplete="name" />
          <Field label="Job title" name="jobTitle" autoComplete="organization-title" />
          <Field label="Business email" name="email" type="email" required autoComplete="email" />
          <Field label="Password" name="password" type="password" required autoComplete="new-password" hint="At least 12 characters, with a letter and a number." />
          <Field label="Company name" name="organizationName" required autoComplete="organization" />
          <Field label="Country of registration" name="country" required autoComplete="country-name" />
          <Field label="Company registration number" name="registrationNumber" hint="As shown on your trade register." />
          <Field label="Website" name="website" type="url" placeholder="https://example.com" />
          <Field label="Business activity" name="industry" placeholder="Distribution, brand owner, wholesale…" />
          <label className="hubCheck hubSpan">
            <input type="checkbox" name="consent" required />
            <span>
              I confirm this is a lawful business enquiry from an adult-market company, and I accept that KOKEN reviews the
              company record before granting technical access.
            </span>
          </label>
          <div className="hubSpan">
            <button type="submit" className="submitButton">Create account</button>
          </div>
        </form>
        <p className="hubSmall">Already registered? <Link href="/partner/login">Sign in</Link>.</p>
      </div>
    </main>
  );
}
