import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { can, isStaff, ORG_STATUS_LABELS } from "@/lib/rbac";
import HubShell from "@/components/hub/HubShell";
import { Card, Empty, Notice, Status } from "@/components/hub/ui";
import { reviewOrganizationAction, setCapacityConfigAction } from "./actions";

export const dynamic = "force-dynamic";

export default async function AdminHome({ searchParams }: { searchParams: { error?: string; done?: string } }) {
  const user = await requireUser();
  if (!isStaff(user.roles)) redirect("/partner/portal");
  if (!can(user.roles, "view_analytics") && !can(user.roles, "manage_organizations")) redirect("/partner/portal?denied=admin");

  const [orgs, projects, checks, inquiries, documents, escalations, counts, activeConfig, audits] = await Promise.all([
    db.organization.findMany({ orderBy: [{ verificationStatus: "asc" }, { createdAt: "desc" }], take: 20 }),
    db.oEMProject.count(),
    db.compatibilityCheck.count(),
    db.inquiry.count(),
    db.document.count({ where: { isApproved: true } }),
    db.aIMessage.count({ where: { escalated: true } }),
    Promise.all([
      db.organization.count({ where: { verificationStatus: "VERIFIED" } }),
      db.oEMProject.count({ where: { status: { notIn: ["DRAFT", "CLOSED"] } } }),
      db.oEMProject.count({ where: { status: "SUBMITTED" } }),
      db.inquiry.count({ where: { status: "NEW" } }),
    ]),
    db.capacityConfiguration.findFirst({ where: { isActive: true } }),
    db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 12, include: { actor: true } }),
  ]);
  const [verifiedOrgs, activeProjects, newProjects, newInquiries] = counts;

  return (
    <HubShell user={user} eyebrow="Internal workspace" title="Operations overview">
      {searchParams.error && <Notice tone="bad">{searchParams.error}</Notice>}
      {searchParams.done && <Notice tone="good">Saved. The change is in the audit log.</Notice>}

      <div className="hubStats">
        <div><strong>{verifiedOrgs}</strong><span>Verified partners</span></div>
        <div><strong>{newProjects}</strong><span>Projects awaiting review</span></div>
        <div><strong>{activeProjects}</strong><span>Active projects</span></div>
        <div><strong>{newInquiries}</strong><span>New inquiries</span></div>
        <div><strong>{inquiries}</strong><span>All inquiries</span></div>
        <div><strong>{checks}</strong><span>Compatibility checks</span></div>
        <div><strong>{documents}</strong><span>Approved documents</span></div>
        <div><strong>{escalations}</strong><span>AI escalations</span></div>
      </div>
      <p className="hubSmall">Every figure is a live count from the database for this site. No sample metrics are shown.</p>

      <Card title="Business verification queue">
        {!can(user.roles, "manage_organizations") ? <p className="hubSmall">Your role can view but not approve organizations.</p> : orgs.length === 0 ? <Empty>No organizations.</Empty> : (
          <div className="hubTableWrap">
            <table className="hubTable">
              <thead><tr><th scope="col">Company</th><th scope="col">Country</th><th scope="col">Status</th><th scope="col">Decision</th></tr></thead>
              <tbody>
                {orgs.map((organization) => (
                  <tr key={organization.id}>
                    <th scope="row">{organization.name}<br /><small>{organization.registrationNumber ?? "no registration number"}</small></th>
                    <td>{organization.country}</td>
                    <td><Status value={organization.verificationStatus} label={ORG_STATUS_LABELS[organization.verificationStatus]} /></td>
                    <td>
                      <form action={reviewOrganizationAction} className="hubInlineForm">
                        <input type="hidden" name="organizationId" value={organization.id} />
                        <input name="note" placeholder="Decision note" aria-label={`Decision note for ${organization.name}`} />
                        <button name="decision" value="VERIFIED" className="hubMiniButton">Verify</button>
                        <button name="decision" value="REJECTED" className="hubMiniButton danger">Reject</button>
                        <button name="decision" value="SUSPENDED" className="hubMiniButton">Suspend</button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Factory configuration for the capacity planner">
        {activeConfig ? (
          <p className="hubSmall">
            Active: <strong>{activeConfig.name}</strong> · {activeConfig.lines} line(s), {activeConfig.unitsPerLinePerDay.toLocaleString("en-GB")} units/line/day,
            {" "}{activeConfig.efficiencyPct}% efficiency, {activeConfig.workingDaysPerWeek} days/week, {activeConfig.maintenanceDays} maintenance and {activeConfig.inspectionDays} inspection days.
          </p>
        ) : <p className="hubSmall">No active configuration. The planner refuses to run until one is set.</p>}
        {can(user.roles, "configure_capacity") && (
          <form action={setCapacityConfigAction} className="hubForm hubFormGrid">
            <label className="hubField"><span>Configuration name</span><input name="name" required placeholder="Line 1 and 2, Q1 2027 plan" /></label>
            <label className="hubField"><span>Lines</span><input name="lines" type="number" min={1} required defaultValue={activeConfig?.lines ?? 1} /></label>
            <label className="hubField"><span>Units per line per day</span><input name="unitsPerLinePerDay" type="number" min={1} required defaultValue={activeConfig?.unitsPerLinePerDay ?? 0} /></label>
            <label className="hubField"><span>Efficiency %</span><input name="efficiencyPct" type="number" min={1} max={100} required defaultValue={activeConfig?.efficiencyPct ?? 85} /></label>
            <label className="hubField"><span>Working days per week</span><input name="workingDaysPerWeek" type="number" min={1} max={7} required defaultValue={activeConfig?.workingDaysPerWeek ?? 6} /></label>
            <label className="hubField"><span>Maintenance days</span><input name="maintenanceDays" type="number" min={0} required defaultValue={activeConfig?.maintenanceDays ?? 0} /></label>
            <label className="hubField"><span>Inspection days</span><input name="inspectionDays" type="number" min={0} required defaultValue={activeConfig?.inspectionDays ?? 0} /></label>
            <div className="hubSpan"><button type="submit" className="submitButton">Activate this configuration</button></div>
          </form>
        )}
      </Card>

      <Card title="Recent audit events">
        {audits.length === 0 ? <Empty>No events yet.</Empty> : (
          <ul className="hubRows">
            {audits.map((entry) => (
              <li key={entry.id}>
                <strong>{entry.action}</strong>
                <span>{entry.entity}{entry.entityId ? ` · ${entry.entityId.slice(0, 8)}` : ""} · {entry.actor?.name ?? "system"}</span>
                <small>{entry.createdAt.toISOString().slice(0, 16).replace("T", " ")}</small>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </HubShell>
  );
}
