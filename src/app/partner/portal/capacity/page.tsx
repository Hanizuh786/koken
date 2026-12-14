import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { isVerified, requireUser } from "@/lib/auth";
import { isStaff } from "@/lib/rbac";
import HubShell from "@/components/hub/HubShell";
import CapacityForm from "@/components/hub/CapacityForm";
import { Card, Empty } from "@/components/hub/ui";

export const dynamic = "force-dynamic";

export default async function CapacityPage() {
  const user = await requireUser();
  if (isStaff(user.roles)) redirect("/partner/admin/content");
  if (!isVerified(user) || !user.organizationId) redirect("/partner/verification");

  const config = await db.capacityConfiguration.findFirst({ where: { isActive: true }, orderBy: { updatedAt: "desc" } });
  const history = await db.capacityEstimate.findMany({ where: { organizationId: user.organizationId }, orderBy: { createdAt: "desc" }, take: 8 });

  return (
    <HubShell user={user} eyebrow="Capacity and lead time" title="Preliminary production planning">
      {config && (
        <Card title="Factory data in use">
          <dl className="hubKeyValue">
            <div><dt>Configuration</dt><dd>{config.name}</dd></div>
            <div><dt>Lines</dt><dd>{config.lines}</dd></div>
            <div><dt>Units per line per day</dt><dd>{config.unitsPerLinePerDay.toLocaleString("en-GB")}</dd></div>
            <div><dt>Efficiency assumption</dt><dd>{config.efficiencyPct}%</dd></div>
            <div><dt>Working days per week</dt><dd>{config.workingDaysPerWeek}</dd></div>
            <div><dt>Maintenance and inspection days</dt><dd>{config.maintenanceDays} + {config.inspectionDays}</dd></div>
          </dl>
          <p className="hubSmall">Set by an administrator. Contact the team if a figure looks wrong.</p>
        </Card>
      )}

      <CapacityForm configured={Boolean(config)} />

      <Card title="Your recent estimates">
        {history.length === 0 ? <Empty>No estimates yet.</Empty> : (
          <div className="hubTableWrap">
            <table className="hubTable">
              <thead><tr><th scope="col">Date</th><th scope="col">Volume</th><th scope="col">Production days</th><th scope="col">Use</th></tr></thead>
              <tbody>
                {history.map((row) => (
                  <tr key={row.id}>
                    <td>{row.createdAt.toISOString().slice(0, 10)}</td>
                    <th scope="row">{row.volume.toLocaleString("en-GB")}</th>
                    <td>{row.productionDays}</td>
                    <td>{row.utilizationPct}%</td>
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
