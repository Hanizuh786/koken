import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { isVerified, requireUser } from "@/lib/auth";
import { isStaff } from "@/lib/rbac";
import HubShell from "@/components/hub/HubShell";
import { Card, Empty } from "@/components/hub/ui";

export const dynamic = "force-dynamic";

export default async function PartnerCapabilitiesPage() {
  const user = await requireUser();
  if (isStaff(user.roles)) redirect("/partner/admin/content");
  if (!isVerified(user)) redirect("/partner/verification");

  const capabilities = await db.manufacturingCapability.findMany({
    where: { verificationStatus: "APPROVED", isPublished: true },
    orderBy: [{ category: "asc" }, { name: "asc" }],
    include: { documents: true },
  });

  return (
    <HubShell user={user} eyebrow="Capability explorer" title="Approved manufacturing capabilities">
      <p className="hubSmall">
        Only records approved by engineering, with a review date, appear here. A missing record means the capability is not
        confirmed, not that it is absent.
      </p>
      {capabilities.length === 0 ? (
        <Empty>No capability record is published yet. Ask the team about a specific process.</Empty>
      ) : (
        <div className="hubGrid">
          {capabilities.map((capability) => (
            <Card key={capability.id} title={capability.name}>
              <p className="hubTagRow">{capability.category} · reviewed {capability.lastReviewAt?.toISOString().slice(0, 10) ?? "not recorded"}</p>
              <p>{capability.description}</p>
              {capability.applicableStandards && <p className="hubSmall"><strong>Standards:</strong> {capability.applicableStandards}</p>}
              {capability.documents.length > 0 && (
                <p className="hubSmall"><strong>Documents:</strong> {capability.documents.map((doc) => doc.title).join(", ")}</p>
              )}
              <a className="hubLinkButton" href={`/partner/portal/inquiries?topic=${encodeURIComponent(capability.name)}`}>Contact engineering →</a>
            </Card>
          ))}
        </div>
      )}
    </HubShell>
  );
}
