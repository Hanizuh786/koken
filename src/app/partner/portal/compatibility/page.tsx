import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { isVerified, requireUser } from "@/lib/auth";
import { isStaff } from "@/lib/rbac";
import HubShell from "@/components/hub/HubShell";
import CompatibilityForm from "@/components/hub/CompatibilityForm";
import { Card, Empty, Status } from "@/components/hub/ui";

export const dynamic = "force-dynamic";

export default async function CompatibilityPage() {
  const user = await requireUser();
  if (isStaff(user.roles)) redirect("/partner/admin/content");
  if (!isVerified(user) || !user.organizationId) redirect("/partner/verification");

  const history = await db.compatibilityCheck.findMany({
    where: { organizationId: user.organizationId },
    orderBy: { createdAt: "desc" },
    take: 10,
  });
  const devices = await db.deviceModel.findMany({
    where: { records: { some: { approvedAt: { not: null } } } },
    orderBy: [{ manufacturer: "asc" }, { model: "asc" }],
    take: 20,
  });

  return (
    <HubShell user={user} eyebrow="Technical compatibility" title="Check a device and stick pairing">
      <CompatibilityForm />

      <Card title="Device models with an approved record">
        {devices.length === 0 ? (
          <Empty>No approved device record yet. Ask engineering about your device.</Empty>
        ) : (
          <ul className="hubTagRow">
            {devices.map((device) => <li key={device.id}>{device.manufacturer} {device.model}{device.heatingTechnology ? ` · ${device.heatingTechnology}` : ""}</li>)}
          </ul>
        )}
        <p className="hubSmall">A model on this list may still be incompatible. The record decides, not the list.</p>
      </Card>

      <Card title="Your last checks">
        {history.length === 0 ? <Empty>No checks yet.</Empty> : (
          <div className="hubTableWrap">
            <table className="hubTable">
              <thead><tr><th scope="col">Date</th><th scope="col">Device</th><th scope="col">Result</th></tr></thead>
              <tbody>
                {history.map((check) => (
                  <tr key={check.id}>
                    <td>{check.createdAt.toISOString().slice(0, 10)}</td>
                    <th scope="row">{check.deviceManufacturer} {check.deviceModel}</th>
                    <td><Status value={check.result} /></td>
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
