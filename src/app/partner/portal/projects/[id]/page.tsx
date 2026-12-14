import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { isVerified, requireUser } from "@/lib/auth";
import { PROJECT_STATUS_LABELS, isStaff } from "@/lib/rbac";
import HubShell from "@/components/hub/HubShell";
import ProjectWizard from "@/components/hub/ProjectWizard";
import { BackLink, Card, KeyValue, Notice, Status } from "@/components/hub/ui";
import { saveProjectDraftAction, submitProjectAction } from "../../actions";

export const dynamic = "force-dynamic";

const CATEGORIES = ["Private label", "OEM", "Bulk supply", "Granules supply", "Device programme"];
const SERVICES = ["Stick production", "Granules manufacturing", "Flavour development", "Packaging", "Artwork support", "Export documentation"];

export default async function ProjectPage({ params, searchParams }: { params: { id: string }; searchParams: { error?: string; saved?: string; submitted?: string } }) {
  const user = await requireUser();
  if (isStaff(user.roles)) redirect("/partner/admin/work");
  if (!isVerified(user) || !user.organizationId) redirect("/partner/verification");

  // Tenant scope in the query itself: an id from another company returns nothing.
  const project = await db.oEMProject.findFirst({
    where: { id: params.id, organizationId: user.organizationId },
    include: { milestones: { orderBy: { createdAt: "asc" } } },
  });
  if (!project) notFound();

  const services = JSON.parse(project.services) as string[];

  return (
    <HubShell user={user} eyebrow="Project" title={project.reference}>
      <BackLink href="/partner/portal/projects">All projects</BackLink>
      {searchParams.saved && <Notice tone="good">Draft saved.</Notice>}
      {searchParams.submitted && <Notice tone="good">Brief submitted. Business verification is the first review step.</Notice>}
      {searchParams.error && <Notice tone="bad">{searchParams.error}</Notice>}

      <div className="hubGrid">
        <Card title="Project summary">
          <KeyValue
            rows={[
              ["Status", <Status key="s" value={project.status} label={PROJECT_STATUS_LABELS[project.status]} />],
              ["Category", project.category],
              ["Services", services.join(", ")],
              ["Target market", project.targetJurisdiction],
              ["Annual volume", project.estimatedAnnualVolume ? project.estimatedAnnualVolume.toLocaleString("en-GB") : "Not stated"],
              ["Timeline", project.timeline ?? "Not stated"],
              ["Contact", `${project.contactName ?? "—"}${project.contactRole ? `, ${project.contactRole}` : ""}`],
              ["Submitted", project.submittedAt ? project.submittedAt.toISOString().slice(0, 10) : "Not submitted"],
            ]}
          />
        </Card>

        <Card title="Review stages">
          {project.milestones.length === 0 ? <p className="hubSmall">Stages appear after submission.</p> : (
            <ol className="hubMilestones">
              {project.milestones.map((milestone) => (
                <li key={milestone.id}>
                  <Status value={milestone.status} />
                  <span>{milestone.title}</span>
                  <small>{milestone.completedAt ? `Completed ${milestone.completedAt.toISOString().slice(0, 10)}` : "Awaiting"}</small>
                </li>
              ))}
            </ol>
          )}
          <p className="hubSmall">Dates are not promises. Commercial terms are discussed only after review.</p>
        </Card>
      </div>

      {(project.notes || project.regulatoryNotes) && (
        <Card title="Your notes">
          {project.regulatoryNotes && <p><strong>Regulatory:</strong> {project.regulatoryNotes}</p>}
          {project.notes && <p><strong>Project:</strong> {project.notes}</p>}
        </Card>
      )}

      {project.status === "DRAFT" && (
        <Card title="Continue this draft">
          <ProjectWizard
            projectId={project.id}
            save={saveProjectDraftAction}
            submit={submitProjectAction}
            categories={CATEGORIES}
            services={SERVICES}
            defaults={{
              category: project.category,
              services,
              targetJurisdiction: project.targetJurisdiction,
              estimatedAnnualVolume: project.estimatedAnnualVolume,
              timeline: project.timeline ?? "",
              regulatoryNotes: project.regulatoryNotes ?? "",
              contactName: project.contactName ?? user.name,
              contactRole: project.contactRole ?? "",
              notes: project.notes ?? "",
            }}
          />
        </Card>
      )}
    </HubShell>
  );
}
