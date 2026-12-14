import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { isVerified, requireUser } from "@/lib/auth";
import { isStaff } from "@/lib/rbac";
import HubShell from "@/components/hub/HubShell";
import { Card, Empty } from "@/components/hub/ui";

export const dynamic = "force-dynamic";

export default async function DocumentsPage() {
  const user = await requireUser();
  if (isStaff(user.roles)) redirect("/partner/admin/content");
  if (!isVerified(user) || !user.organizationId) redirect("/partner/verification");

  // Access rule is in the query: approved documents at PUBLIC, VERIFIED, or PARTNER with a grant
  // for this organization. INTERNAL documents are never returned to a partner.
  const documents = await db.document.findMany({
    where: {
      isApproved: true,
      OR: [
        { accessLevel: { in: ["PUBLIC", "VERIFIED"] } },
        { accessLevel: "PARTNER", grants: { some: { organizationId: user.organizationId } } },
      ],
    },
    include: { versions: { orderBy: { version: "desc" }, take: 1 } },
    orderBy: { updatedAt: "desc" },
  });

  return (
    <HubShell user={user} eyebrow="Quality and compliance" title="Your document library">
      <p className="hubSmall">Downloads are recorded. Documents marked partner-only need a direct grant from the quality team.</p>
      {documents.length === 0 ? <Empty>No document is available at your access level yet.</Empty> : (
        <div className="hubTableWrap">
          <table className="hubTable">
            <thead><tr><th scope="col">Document</th><th scope="col">Category</th><th scope="col">Version</th><th scope="col">Expires</th><th scope="col">File</th></tr></thead>
            <tbody>
              {documents.map((document) => {
                const latest = document.versions[0];
                return (
                  <tr key={document.id}>
                    <th scope="row">{document.title}</th>
                    <td>{document.category}</td>
                    <td>{latest ? `v${latest.version}` : "—"}</td>
                    <td>{latest?.expiresAt ? latest.expiresAt.toISOString().slice(0, 10) : "—"}</td>
                    <td>{latest ? <a href={`/api/partner/documents/${document.id}/download`} className="hubLinkButton">Download</a> : "No file"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Card title="Need another document?">
        <p>Ask the quality team for a specific certificate, test report or specification. Requests are tracked in the inquiry inbox.</p>
        <a className="hubLinkButton" href="/partner/portal/inquiries?topic=Document%20request">Request a document →</a>
      </Card>
    </HubShell>
  );
}
