import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentUser, isVerified } from "@/lib/auth";
import { isStaff } from "@/lib/rbac";
import { submitVerificationAction } from "../actions";
import { Area, Card, Field, KeyValue, Notice, Status } from "@/components/hub/ui";

export const dynamic = "force-dynamic";

export default async function VerificationPage({ searchParams }: { searchParams: { error?: string; sent?: string } }) {
  const user = await getCurrentUser();
  if (!user) redirect("/partner/login");
  if (!user.organizationId) {
    return <main className="hubPage"><Card title="No company record"><p>Your account is not linked to a company. Contact the administrator.</p></Card></main>;
  }
  if (isVerified(user) || isStaff(user.roles)) redirect("/partner/portal");

  const organization = await db.organization.findUniqueOrThrow({ where: { id: user.organizationId } });
  const editable = organization.verificationStatus === "PENDING" || organization.verificationStatus === "REJECTED";

  return (
    <main className="hubPage">
      <p className="eyebrow">Business verification</p>
      <h1>{organization.name}</h1>
      <div className="hubGrid">
        <Card title="Current status">
          <Status value={organization.verificationStatus} />
          <KeyValue
            rows={[
              ["Country", organization.country],
              ["Registration number", organization.registrationNumber ?? "Not provided"],
              ["Legal contact", organization.legalContactName ?? "Not provided"],
              ["Submitted", organization.updatedAt.toISOString().slice(0, 10)],
            ]}
          />
          <p className="hubSmall">
            {organization.verificationStatus === "UNDER_REVIEW"
              ? "The compliance team is reviewing this record. You will see a notification in the portal when the decision is made."
              : organization.verificationStatus === "REJECTED"
                ? `The review was not successful: ${organization.verificationNote ?? "no reason recorded"}. Correct the record and submit again.`
                : "Complete the form to send this record for review."}
          </p>
          {searchParams.sent && <Notice tone="good">Submitted. The compliance team will review the record.</Notice>}
        </Card>

        {editable && (
          <Card title="Send the business record">
            {searchParams.error && <Notice tone="bad">{searchParams.error}</Notice>}
            <form action={submitVerificationAction} className="hubForm">
              <Field label="Company registration number" name="registrationNumber" required defaultValue={organization.registrationNumber ?? ""} />
              <Field label="Website" name="website" type="url" defaultValue={organization.website ?? ""} />
              <Field label="Legal contact name" name="legalContactName" required defaultValue={organization.legalContactName ?? ""} />
              <Field label="Legal contact email" name="legalContactEmail" type="email" required defaultValue={organization.legalContactEmail ?? ""} />
              <Area
                label="What does your company do, and which market do you serve?"
                name="note"
                required
                defaultValue={organization.verificationNote ?? ""}
                placeholder="Example: importer and distributor of next-generation products in the United Kingdom. We hold a trade licence and an import licence."
              />
              <button type="submit" className="submitButton">Send for review</button>
            </form>
            <p className="hubSmall">We do not ask for identity documents here. The compliance team contacts you if it needs them.</p>
          </Card>
        )}

        <Card title="What opens after verification">
          <ul className="hubList">
            <li>Compatibility checks against approved engineering records</li>
            <li>OEM project planning and review tracking</li>
            <li>Quality and technical documents at your access level</li>
            <li>Preliminary capacity estimates</li>
            <li>Technical assistant and engineering contact</li>
          </ul>
          <p className="hubSmall">Questions about the process? <Link href="/partner/portal/inquiries">Contact the team</Link>.</p>
        </Card>
      </div>
    </main>
  );
}
