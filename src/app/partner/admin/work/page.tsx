import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { PROJECT_STATUS_LABELS, PROJECT_STATUSES, can, isStaff } from "@/lib/rbac";
import HubShell from "@/components/hub/HubShell";
import { Card, Empty, Notice, Status } from "@/components/hub/ui";
import { answerInquiryAction, setProjectStatusAction } from "../actions";

export const dynamic = "force-dynamic";

export default async function AdminWorkPage({ searchParams }: { searchParams: { error?: string; done?: string } }) {
  const user = await requireUser();
  if (!isStaff(user.roles)) redirect("/partner/portal");
  if (!can(user.roles, "manage_projects") && !can(user.roles, "manage_inquiries")) redirect("/partner/portal?denied=work");

  const [projects, inquiries, meetings, staff] = await Promise.all([
    db.oEMProject.findMany({ orderBy: { updatedAt: "desc" }, take: 25, include: { organization: true } }),
    db.inquiry.findMany({ orderBy: { createdAt: "desc" }, take: 20, include: { organization: true, createdBy: true, assignedTo: true } }),
    db.meetingRequest.findMany({ orderBy: { preferredAt: "asc" }, take: 10, include: { organization: true } }),
    db.user.findMany({ where: { roles: { some: { role: { key: { not: "VERIFIED_PARTNER" } } } } }, select: { id: true, name: true } }),
  ]);

  return (
    <HubShell user={user} eyebrow="Internal workspace" title="Projects and inquiries">
      {searchParams.error && <Notice tone="bad">{searchParams.error}</Notice>}
      {searchParams.done && <Notice tone="good">Saved.</Notice>}
      <p className="hubSmall">Internal figures. Nothing here is shared with a partner except their own project status.</p>

      <Card title="OEM projects">
        {projects.length === 0 ? <Empty>No projects.</Empty> : (
          <div className="hubTableWrap">
            <table className="hubTable">
              <thead><tr><th scope="col">Reference</th><th scope="col">Company</th><th scope="col">Market</th><th scope="col">Status</th><th scope="col">Change</th></tr></thead>
              <tbody>
                {projects.map((project) => (
                  <tr key={project.id}>
                    <th scope="row">{project.reference}</th>
                    <td>{project.organization.name}</td>
                    <td>{project.targetJurisdiction}</td>
                    <td><Status value={project.status} label={PROJECT_STATUS_LABELS[project.status]} /></td>
                    <td>
                      {can(user.roles, "manage_projects") ? (
                        <form action={setProjectStatusAction} className="hubInlineForm">
                          <input type="hidden" name="projectId" value={project.id} />
                          <select name="status" defaultValue={project.status} aria-label={`Status for ${project.reference}`}>
                            {PROJECT_STATUSES.map((status) => <option key={status} value={status}>{PROJECT_STATUS_LABELS[status]}</option>)}
                          </select>
                          <button className="hubMiniButton">Update</button>
                        </form>
                      ) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Inquiry inbox">
        {inquiries.length === 0 ? <Empty>No inquiries.</Empty> : (
          <div className="hubTableWrap">
            <table className="hubTable">
              <thead><tr><th scope="col">Date</th><th scope="col">Company</th><th scope="col">Subject</th><th scope="col">Status</th><th scope="col">Answer</th></tr></thead>
              <tbody>
                {inquiries.map((inquiry) => (
                  <tr key={inquiry.id}>
                    <td>{inquiry.createdAt.toISOString().slice(0, 10)}</td>
                    <td>{inquiry.organization.name}</td>
                    <th scope="row">{inquiry.subject}<br /><small>{inquiry.message.slice(0, 110)}</small></th>
                    <td><Status value={inquiry.status} /></td>
                    <td>
                      {can(user.roles, "manage_inquiries") ? (
                        <form action={answerInquiryAction} className="hubStackForm">
                          <input type="hidden" name="inquiryId" value={inquiry.id} />
                          <textarea name="answer" rows={2} defaultValue={inquiry.answer ?? ""} placeholder="Answer to the partner" required />
                          <select name="assignedToId" defaultValue={inquiry.assignedToId ?? ""} aria-label="Assign to">
                            <option value="">Keep unassigned</option>
                            {staff.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
                          </select>
                          <button className="hubMiniButton">Send answer</button>
                        </form>
                      ) : inquiry.answer ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Meeting requests">
        {meetings.length === 0 ? <Empty>No requests.</Empty> : (
          <ul className="hubRows">
            {meetings.map((meeting) => (
              <li key={meeting.id}>
                <strong>{meeting.preferredAt.toISOString().slice(0, 16).replace("T", " ")}</strong>
                <span>{meeting.organization.name} · {meeting.mode.toLowerCase()} · {meeting.durationMins} min</span>
                <Status value={meeting.status} />
              </li>
            ))}
          </ul>
        )}
        <p className="hubSmall">Confirm the meeting in Outlook or Teams, then tell the partner through the inquiry answer.</p>
      </Card>

      <p className="hubSmall"><Link href="/partner/admin">Back to overview</Link></p>
    </HubShell>
  );
}
