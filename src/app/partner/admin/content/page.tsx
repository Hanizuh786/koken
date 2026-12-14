import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { can, isStaff } from "@/lib/rbac";
import HubShell from "@/components/hub/HubShell";
import { Card, Empty, Notice, Status } from "@/components/hub/ui";
import { approveDocumentAction, createCapabilityAction, createCompatibilityRecordAction, createKnowledgeAction, decideCapabilityAction, uploadDocumentAction } from "../actions";

export const dynamic = "force-dynamic";

export default async function AdminContentPage({ searchParams }: { searchParams: { error?: string; done?: string } }) {
  const user = await requireUser();
  if (!isStaff(user.roles)) redirect("/partner/portal");
  if (!can(user.roles, "approve_capabilities") && !can(user.roles, "manage_knowledge") && !can(user.roles, "upload_documents") && !can(user.roles, "approve_compatibility")) {
    redirect("/partner/portal?denied=content");
  }

  const [capabilities, devices, knowledge, documents] = await Promise.all([
    db.manufacturingCapability.findMany({ orderBy: { updatedAt: "desc" }, include: { documents: true } }),
    db.deviceModel.findMany({ orderBy: [{ manufacturer: "asc" }, { model: "asc" }], include: { records: { include: { evidence: true } } } }),
    db.knowledgeSource.findMany({ orderBy: { createdAt: "desc" }, take: 25 }),
    db.document.findMany({ orderBy: { createdAt: "desc" }, take: 25, include: { versions: { orderBy: { version: "desc" }, take: 1 } } }),
  ]);

  return (
    <HubShell user={user} eyebrow="Internal workspace" title="Capabilities, compatibility, documents and knowledge">
      {searchParams.error && <Notice tone="bad">{searchParams.error}</Notice>}
      {searchParams.done && <Notice tone="good">Saved. Partners see the change at once.</Notice>}

      <Card title="Manufacturing capabilities">
        {capabilities.length === 0 ? <Empty>No records yet.</Empty> : (
          <div className="hubTableWrap">
            <table className="hubTable">
              <thead><tr><th scope="col">Name</th><th scope="col">Category</th><th scope="col">Status</th><th scope="col">Reviewed</th><th scope="col">Decision</th></tr></thead>
              <tbody>
                {capabilities.map((capability) => (
                  <tr key={capability.id}>
                    <th scope="row">{capability.name}</th>
                    <td>{capability.category}</td>
                    <td><Status value={capability.verificationStatus} />{capability.isPublished ? "" : <small> not published</small>}</td>
                    <td>{capability.lastReviewAt?.toISOString().slice(0, 10) ?? "—"}</td>
                    <td>
                      {can(user.roles, "approve_capabilities") ? (
                        <form action={decideCapabilityAction} className="hubInlineForm">
                          <input type="hidden" name="capabilityId" value={capability.id} />
                          <button name="decision" value="APPROVED" className="hubMiniButton">Approve</button>
                          <button name="decision" value="ARCHIVED" className="hubMiniButton danger">Archive</button>
                        </form>
                      ) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {can(user.roles, "approve_capabilities") && (
          <form action={createCapabilityAction} className="hubForm hubFormGrid">
            <label className="hubField"><span>Name</span><input name="name" required placeholder="Stick assembly, line 1" /></label>
            <label className="hubField"><span>Category</span><input name="category" required placeholder="Production, quality, process" /></label>
            <label className="hubField hubSpan"><span>Description (30 characters or more)</span><textarea name="description" rows={3} required /></label>
            <label className="hubField"><span>Applicable standards</span><input name="applicableStandards" placeholder="Only real, documented standards" /></label>
            <label className="hubField"><span>Document note</span><input name="documentNote" placeholder="Which document supports this record?" /></label>
            <div className="hubSpan"><button type="submit" className="submitButton">Create record</button></div>
          </form>
        )}
        <p className="hubSmall">A new record starts unpublished. Only an approved record with a review date reaches a partner.</p>
      </Card>

      <Card title="Compatibility records">
        {devices.length === 0 ? <Empty>No device records.</Empty> : (
          <ul className="hubRows">
            {devices.map((device) => (
              <li key={device.id}>
                <strong>{device.manufacturer} {device.model}</strong>
                <span>
                  {device.records.length === 0 ? "No approved record" : device.records.map((record) => `${record.status} · ${record.evidence.filter((e) => e.approved).length} approved evidence item(s)`).join("; ")}
                </span>
              </li>
            ))}
          </ul>
        )}
        {can(user.roles, "approve_compatibility") && (
          <form action={createCompatibilityRecordAction} className="hubForm hubFormGrid">
            <label className="hubField"><span>Device manufacturer</span><input name="manufacturer" required /></label>
            <label className="hubField"><span>Device model</span><input name="model" required /></label>
            <label className="hubField hubSpan"><span>Stick type or specification</span><input name="stickType" required placeholder="Heated tobacco stick, 45 mm" /></label>
            <label className="hubField"><span>Result</span><select name="status" required><option value="COMPATIBLE">Compatible</option><option value="INCOMPATIBLE">Incompatible</option></select></label>
            <label className="hubField"><span>Stick length (mm)</span><input name="stickLengthMm" type="number" step="0.1" min={10} max={120} /></label>
            <label className="hubField"><span>Tolerance (mm)</span><input name="toleranceMm" type="number" step="0.1" min={0} max={10} /></label>
            <label className="hubField"><span>Evidence document title</span><input name="evidenceTitle" required placeholder="Test report reference" /></label>
            <label className="hubField"><span>Evidence reference</span><input name="evidenceRef" /></label>
            <label className="hubField hubSpan"><span>Known limitations</span><textarea name="limitations" rows={2} /></label>
            <div className="hubSpan"><button type="submit" className="submitButton">Approve and publish record</button></div>
          </form>
        )}
        <p className="hubSmall">A record is published already approved, because only this role can create one. Every record needs approved evidence.</p>
      </Card>

      <Card title="Document portal">
        {documents.length === 0 ? <Empty>No documents.</Empty> : (
          <div className="hubTableWrap">
            <table className="hubTable">
              <thead><tr><th scope="col">Title</th><th scope="col">Category</th><th scope="col">Access</th><th scope="col">State</th><th scope="col">Version</th><th scope="col">Action</th></tr></thead>
              <tbody>
                {documents.map((document) => (
                  <tr key={document.id}>
                    <th scope="row">{document.title}</th>
                    <td>{document.category}</td>
                    <td>{document.accessLevel}</td>
                    <td><Status value={document.isApproved ? "APPROVED" : "PENDING"} /></td>
                    <td>{document.versions[0] ? `v${document.versions[0].version}` : "—"}</td>
                    <td>
                      {can(user.roles, "approve_documents") ? (
                        <form action={approveDocumentAction} className="hubInlineForm">
                          <input type="hidden" name="documentId" value={document.id} />
                          <button className="hubMiniButton">{document.isApproved ? "Unapprove" : "Approve"}</button>
                        </form>
                      ) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {can(user.roles, "upload_documents") && (
          <form action={uploadDocumentAction} className="hubForm hubFormGrid" encType="multipart/form-data">
            <label className="hubField"><span>Title</span><input name="title" required /></label>
            <label className="hubField"><span>Category</span><input name="category" defaultValue="Technical" /></label>
            <label className="hubField"><span>Access level</span>
              <select name="accessLevel" defaultValue="VERIFIED">
                <option value="PUBLIC">Public</option>
                <option value="VERIFIED">Verified business</option>
                <option value="PARTNER">Approved partner only</option>
                <option value="INTERNAL">Internal only</option>
              </select>
            </label>
            <label className="hubField"><span>File (PDF, PNG, JPEG, TXT or CSV, 15 MB max)</span><input type="file" name="file" required accept=".pdf,.png,.jpg,.jpeg,.txt,.csv" /></label>
            <div className="hubSpan"><button type="submit" className="submitButton">Upload</button></div>
          </form>
        )}
        <p className="hubSmall">Files are stored outside the public folder and served only through the access-checked route.</p>
      </Card>

      <Card title="AI knowledge base">
        {knowledge.length === 0 ? <Empty>No knowledge entries.</Empty> : (
          <div className="hubTableWrap">
            <table className="hubTable">
              <thead><tr><th scope="col">Title</th><th scope="col">Category</th><th scope="col">Access</th><th scope="col">Approved</th></tr></thead>
              <tbody>
                {knowledge.map((source) => (
                  <tr key={source.id}>
                    <th scope="row">{source.title}</th>
                    <td>{source.category}</td>
                    <td>{source.accessLevel}</td>
                    <td><Status value={source.approved ? "APPROVED" : "PENDING"} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {can(user.roles, "manage_knowledge") && (
          <form action={createKnowledgeAction} className="hubForm hubFormGrid">
            <label className="hubField"><span>Title</span><input name="title" required /></label>
            <label className="hubField"><span>Category</span><input name="category" required placeholder="Onboarding, OEM, Quality" /></label>
            <label className="hubField"><span>Access level</span>
              <select name="accessLevel" defaultValue="VERIFIED">
                <option value="PUBLIC">Public</option>
                <option value="VERIFIED">Verified business</option>
                <option value="PARTNER">Approved partner</option>
                <option value="INTERNAL">Internal</option>
              </select>
            </label>
            <label className="hubField"><span>Source reference</span><input name="sourceRef" placeholder="Policy number or document id" /></label>
            <label className="hubField hubSpan"><span>Approved content (40 characters or more)</span><textarea name="content" rows={4} required /></label>
            <div className="hubSpan"><button type="submit" className="submitButton">Add and approve</button></div>
          </form>
        )}
        <p className="hubSmall">The assistant answers only from these entries. Do not paste unverified claims, and remove anything outdated.</p>
      </Card>
    </HubShell>
  );
}
