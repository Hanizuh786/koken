import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { isVerified, requireUser } from "@/lib/auth";
import { isStaff, ORG_STATUS_LABELS } from "@/lib/rbac";
import HubShell from "@/components/hub/HubShell";
import { Card, Field, KeyValue, Notice, Status } from "@/components/hub/ui";
import { updateCompanyAction } from "../../actions";

export const dynamic = "force-dynamic";

export default async function SettingsPage({ searchParams }: { searchParams: { saved?: string; error?: string } }) {
  const user = await requireUser();
  if (isStaff(user.roles)) redirect("/partner/admin");
  if (!user.organizationId) redirect("/partner/verification");
  const organization = await db.organization.findUniqueOrThrow({ where: { id: user.organizationId } });
  const verified = isVerified(user);

  return (
    <HubShell user={user} eyebrow="Account" title="Company settings">
      {searchParams.saved && <Notice tone="good">Saved.</Notice>}
      {searchParams.error && <Notice tone="bad">{searchParams.error}</Notice>}

      <div className="hubGrid">
        <Card title="Company record">
          <form action={updateCompanyAction} className="hubForm">
            <Field label="Company name" name="name" required defaultValue={organization.name} />
            <Field label="Country" name="country" required defaultValue={organization.country} />
            <Field label="Website" name="website" type="url" defaultValue={organization.website ?? ""} />
            <button type="submit" className="submitButton">Save changes</button>
          </form>
          <p className="hubSmall">A change to the legal record may send it back to compliance review.</p>
        </Card>

        <Card title="Verification">
          <Status value={organization.verificationStatus} label={ORG_STATUS_LABELS[organization.verificationStatus]} />
          <KeyValue
            rows={[
              ["Registration number", organization.registrationNumber ?? "Not provided"],
              ["Legal contact", organization.legalContactName ?? "Not provided"],
              ["Verified", organization.verifiedAt ? organization.verifiedAt.toISOString().slice(0, 10) : "Not yet"],
            ]}
          />
          {!verified && <p className="hubSmall">Some tools stay closed until the company is verified. <a href="/partner/verification">Open verification</a>.</p>}
        </Card>

        <Card title="Your account">
          <KeyValue
            rows={[
              ["Name", user.name],
              ["Email", user.email],
              ["Role", user.roles.includes("VERIFIED_PARTNER") ? "Verified partner user" : user.roles.join(", ")],
              ["Organization", organization.name],
            ]}
          />
          <p className="hubSmall">Need a role change or a second user? <a href="/partner/portal/inquiries">Ask the account team</a>.</p>
        </Card>
      </div>
    </HubShell>
  );
}
