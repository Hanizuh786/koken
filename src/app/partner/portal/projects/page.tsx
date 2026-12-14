import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { isVerified, requireUser } from "@/lib/auth";
import { PROJECT_STATUS_LABELS, isStaff } from "@/lib/rbac";
import HubShell from "@/components/hub/HubShell";
import { Empty, Status } from "@/components/hub/ui";

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  const user = await requireUser();
  if (isStaff(user.roles)) redirect("/partner/admin/work");
  if (!isVerified(user) || !user.organizationId) redirect("/partner/verification");

  const projects = await db.oEMProject.findMany({ where: { organizationId: user.organizationId }, orderBy: { updatedAt: "desc" } });

  return (
    <HubShell user={user} eyebrow="OEM projects" title="Your project briefs">
      <div className="hubToolbar">
        <Link href="/partner/portal/projects/new" className="linkButton primary">Start a new brief</Link>
        <p className="hubSmall">{projects.length} project(s) for {user.organization?.name}</p>
      </div>

      {projects.length === 0 ? (
        <Empty>No briefs yet. A brief takes about ten minutes and can be saved as a draft.</Empty>
      ) : (
        <div className="hubTableWrap">
          <table className="hubTable">
            <thead><tr><th scope="col">Reference</th><th scope="col">Category</th><th scope="col">Market</th><th scope="col">Status</th><th scope="col">Updated</th></tr></thead>
            <tbody>
              {projects.map((project) => (
                <tr key={project.id}>
                  <th scope="row"><Link href={`/partner/portal/projects/${project.id}`}>{project.reference}</Link></th>
                  <td>{project.category}</td>
                  <td>{project.targetJurisdiction}</td>
                  <td><Status value={project.status} label={PROJECT_STATUS_LABELS[project.status]} /></td>
                  <td>{project.updatedAt.toISOString().slice(0, 10)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </HubShell>
  );
}
