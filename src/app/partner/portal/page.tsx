import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { isVerified, requireUser } from "@/lib/auth";
import { isStaff, PROJECT_STATUS_LABELS } from "@/lib/rbac";
import HubShell from "@/components/hub/HubShell";
import { Card, Empty, Status } from "@/components/hub/ui";

export const dynamic = "force-dynamic";

export default async function PortalHome({ searchParams }: { searchParams: { denied?: string } }) {
  const user = await requireUser();
  if (isStaff(user.roles)) redirect("/partner/admin");
  if (!isVerified(user) || !user.organizationId) redirect("/partner/verification");

  const [projects, checks, inquiries, documents, notifications, meetings] = await Promise.all([
    db.oEMProject.findMany({ where: { organizationId: user.organizationId }, orderBy: { updatedAt: "desc" }, take: 4 }),
    db.compatibilityCheck.findMany({ where: { organizationId: user.organizationId }, orderBy: { createdAt: "desc" }, take: 3 }),
    db.inquiry.findMany({ where: { organizationId: user.organizationId }, orderBy: { createdAt: "desc" }, take: 4 }),
    db.document.count({ where: { isApproved: true, accessLevel: { in: ["VERIFIED", "PUBLIC"] } } }),
    db.notification.findMany({ where: { userId: user.id, readAt: null }, orderBy: { createdAt: "desc" }, take: 5 }),
    db.meetingRequest.findMany({ where: { organizationId: user.organizationId }, orderBy: { createdAt: "desc" }, take: 2 }),
  ]);

  return (
    <HubShell user={user} eyebrow="Partner portal" title={`Welcome, ${user.name.split(" ")[0]}`}>
      {searchParams.denied && <p className="hubNotice hubNotice-warn">That area is for KOKEN staff.</p>}

      <div className="hubStats">
        <div><strong>{projects.length}</strong><span>Open projects</span></div>
        <div><strong>{checks.length}</strong><span>Compatibility checks</span></div>
        <div><strong>{inquiries.length}</strong><span>Inquiries</span></div>
        <div><strong>{documents}</strong><span>Documents available</span></div>
      </div>

      <div className="hubGrid">
        <Card title="Your projects" action={<Link href="/partner/portal/projects" className="hubLinkButton">All projects</Link>}>
          {projects.length === 0 ? (
            <Empty>No projects yet. <Link href="/partner/portal/projects/new">Start an OEM brief</Link>.</Empty>
          ) : (
            <ul className="hubRows">
              {projects.map((project) => (
                <li key={project.id}>
                  <Link href={`/partner/portal/projects/${project.id}`}>{project.reference}</Link>
                  <span>{project.category} · {project.targetJurisdiction}</span>
                  <Status value={project.status} label={PROJECT_STATUS_LABELS[project.status]} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Notifications">
          {notifications.length === 0 ? <Empty>Nothing new.</Empty> : (
            <ul className="hubRows">
              {notifications.map((note) => (
                <li key={note.id}><strong>{note.title}</strong><span>{note.body}</span></li>
              ))}
            </ul>
          )}
          {meetings.length > 0 && (
            <p className="hubSmall">Meeting requests: {meetings.map((m) => `${m.preferredAt.toISOString().slice(0, 10)} (${m.status.toLowerCase()})`).join(", ")}</p>
          )}
        </Card>

        <Card title="Recent compatibility checks">
          {checks.length === 0 ? <Empty>No checks run yet.</Empty> : (
            <ul className="hubRows">
              {checks.map((check) => (
                <li key={check.id}>
                  <strong>{check.deviceManufacturer} {check.deviceModel}</strong>
                  <span>{check.createdAt.toISOString().slice(0, 10)}</span>
                  <Status value={check.result} />
                </li>
              ))}
            </ul>
          )}
          <Link href="/partner/portal/compatibility" className="hubLinkButton">Run a check →</Link>
        </Card>

        <Card title="Recent inquiries">
          {inquiries.length === 0 ? <Empty>No inquiries yet.</Empty> : (
            <ul className="hubRows">
              {inquiries.map((inquiry) => (
                <li key={inquiry.id}><strong>{inquiry.subject}</strong><span>{inquiry.category}</span><Status value={inquiry.status} /></li>
              ))}
            </ul>
          )}
          <Link href="/partner/portal/inquiries" className="hubLinkButton">Open inbox →</Link>
        </Card>
      </div>
    </HubShell>
  );
}
