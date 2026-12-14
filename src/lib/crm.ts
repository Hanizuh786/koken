import { db } from "./db";

// CRM adapter. The platform writes every qualified inquiry to a CRM. Two modes:
//   local    (default) — the inquiry stays in the platform and the sync is recorded in AuditLog
//   dynamics           — set DYNAMICS_WEBHOOK_URL (Power Automate flow) to forward the record
// The Dynamics adapter posts a JSON body and expects HTTP 2xx. It is not tested here because
// no Dynamics tenant is connected; see docs/DEPLOYMENT.md.

export type CrmLead = {
  organizationId: string;
  organizationName: string;
  country: string;
  subject: string;
  category: string;
  inquiryId: string;
  createdAt: Date;
};

export type CrmResult = { mode: "local" | "dynamics"; synced: boolean; detail: string };

export async function pushToCrm(lead: CrmLead): Promise<CrmResult> {
  const webhook = process.env.DYNAMICS_WEBHOOK_URL;
  if (!webhook) {
    await db.auditLog.create({
      data: {
        action: "crm.sync.local",
        entity: "Inquiry",
        entityId: lead.inquiryId,
        organizationId: lead.organizationId,
        meta: JSON.stringify({ note: "DYNAMICS_WEBHOOK_URL not set; lead kept in platform", subject: lead.subject }),
      },
    });
    return { mode: "local", synced: false, detail: "Kept in the platform. Set DYNAMICS_WEBHOOK_URL to forward leads to Dynamics 365." };
  }

  try {
    const res = await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subject: lead.subject,
        category: lead.category,
        account: lead.organizationName,
        country: lead.country,
        source: "HNB Partner Hub",
        inquiryId: lead.inquiryId,
        createdAt: lead.createdAt.toISOString(),
      }),
    });
    const synced = res.ok;
    await db.auditLog.create({
      data: {
        action: synced ? "crm.sync.dynamics" : "crm.sync.failed",
        entity: "Inquiry",
        entityId: lead.inquiryId,
        organizationId: lead.organizationId,
        meta: JSON.stringify({ status: res.status }),
      },
    });
    return { mode: "dynamics", synced, detail: synced ? "Lead forwarded to Dynamics 365." : `Dynamics returned HTTP ${res.status}.` };
  } catch (error) {
    console.error("[crm] forward failed", error);
    return { mode: "dynamics", synced: false, detail: "Dynamics call failed. The lead is still in the platform." };
  }
}
