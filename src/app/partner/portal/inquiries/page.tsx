import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { isVerified, requireUser } from "@/lib/auth";
import { isStaff } from "@/lib/rbac";
import HubShell from "@/components/hub/HubShell";
import { Card, Empty, Notice, Status } from "@/components/hub/ui";
import { createInquiryAction, requestMeetingAction } from "../actions";

export const dynamic = "force-dynamic";

export default async function InquiriesPage({ searchParams }: { searchParams: { error?: string; sent?: string; meeting?: string; topic?: string } }) {
  const user = await requireUser();
  if (isStaff(user.roles)) redirect("/partner/admin/work");
  if (!isVerified(user) || !user.organizationId) redirect("/partner/verification");

  const [inquiries, meetings] = await Promise.all([
    db.inquiry.findMany({ where: { organizationId: user.organizationId }, orderBy: { createdAt: "desc" }, include: { assignedTo: true } }),
    db.meetingRequest.findMany({ where: { organizationId: user.organizationId }, orderBy: { preferredAt: "desc" }, take: 5 }),
  ]);

  return (
    <HubShell user={user} eyebrow="Engineering and account team" title="Inquiries and meetings">
      {searchParams.error && <Notice tone="bad">{searchParams.error}</Notice>}
      {searchParams.sent && <Notice tone="good">Inquiry sent. The team replies within one business day.</Notice>}
      {searchParams.meeting && <Notice tone="good">Meeting request sent. You will get a confirmation.</Notice>}

      <div className="hubGrid">
        <Card title="Ask an engineer or the account team">
          <form action={createInquiryAction} className="hubForm">
            <label className="hubField"><span>Subject <em aria-hidden="true">*</em></span><input name="subject" required defaultValue={searchParams.topic ? `${searchParams.topic} question` : ""} /></label>
            <label className="hubField">
              <span>Category <em aria-hidden="true">*</em></span>
              <select name="category" defaultValue="Engineering">
                {["Engineering", "Quality", "Document request", "Commercial", "OEM project", "Other"].map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <label className="hubField"><span>Message <em aria-hidden="true">*</em></span><textarea name="message" rows={5} required placeholder="Include the device, product or document you refer to." /></label>
            <button type="submit" className="submitButton">Send inquiry</button>
          </form>
        </Card>

        <Card title="Request a meeting">
          <form action={requestMeetingAction} className="hubForm">
            <label className="hubField"><span>Preferred date and time <em aria-hidden="true">*</em></span><input type="datetime-local" name="preferredAt" required /></label>
            <label className="hubField"><span>Length in minutes</span><input type="number" name="durationMins" defaultValue={30} min={15} max={120} /></label>
            <label className="hubField">
              <span>Mode</span>
              <select name="mode" defaultValue="ONLINE">
                <option value="ONLINE">Online call</option>
                <option value="PHONE">Phone</option>
                <option value="ON_SITE">On site</option>
              </select>
            </label>
            <button type="submit" className="linkButton primary">Request meeting</button>
            <p className="hubSmall">Requests are confirmed by the account team. No calendar entry is created automatically.</p>
          </form>
          {meetings.length > 0 && (
            <ul className="hubRows">
              {meetings.map((meeting) => (
                <li key={meeting.id}><strong>{meeting.preferredAt.toISOString().slice(0, 16).replace("T", " ")}</strong><span>{meeting.mode.toLowerCase()} · {meeting.durationMins} min</span><Status value={meeting.status} /></li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title="Your inquiries">
        {inquiries.length === 0 ? <Empty>No inquiries yet.</Empty> : (
          <div className="hubTableWrap">
            <table className="hubTable">
              <thead><tr><th scope="col">Date</th><th scope="col">Subject</th><th scope="col">Category</th><th scope="col">Status</th><th scope="col">Answer</th></tr></thead>
              <tbody>
                {inquiries.map((inquiry) => (
                  <tr key={inquiry.id}>
                    <td>{inquiry.createdAt.toISOString().slice(0, 10)}</td>
                    <th scope="row">{inquiry.subject}</th>
                    <td>{inquiry.category}</td>
                    <td><Status value={inquiry.status} /></td>
                    <td>{inquiry.answer ?? "Awaiting reply"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </HubShell>
  );
}
