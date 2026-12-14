import Link from "next/link";
import { db } from "@/lib/db";
import { getCurrentUser, isVerified } from "@/lib/auth";
import { isStaff } from "@/lib/rbac";
import { Card } from "@/components/hub/ui";

export const dynamic = "force-dynamic";

const MODULES = [
  { title: "Capability explorer", body: "Read approved manufacturing and quality capability records, with standards and review dates.", href: "/partner/portal/capabilities" },
  { title: "Compatibility checker", body: "Submit a device and get an answer based only on engineering-approved records and evidence.", href: "/partner/portal/compatibility" },
  { title: "OEM project planner", body: "Build a multi-step brief, save a draft, submit it for review and follow each stage.", href: "/partner/portal/projects" },
  { title: "Capacity planner", body: "Get a preliminary production window from administrator-set factory data. Never a promise.", href: "/partner/portal/capacity" },
  { title: "Document portal", body: "Quality, audit and technical documents at your access level, with version and expiry dates.", href: "/partner/portal/documents" },
  { title: "Technical assistant", body: "Ask questions and get answers only from approved KOKEN documents, with citations.", href: "/partner/portal/assistant" },
];

export default async function PartnerLandingPage() {
  const user = await getCurrentUser();
  const verified = user ? isVerified(user) : false;
  const staff = user ? isStaff(user.roles) : false;
  const published = await db.manufacturingCapability.count({ where: { verificationStatus: "APPROVED", isPublished: true } });

  return (
    <div className="hubLanding">
      <header className="hubHero">
        <p className="eyebrow">B2B technical evaluation · verified businesses only</p>
        <h1>HNB manufacturing, evaluated on evidence.</h1>
        <p className="hubLead">
          A working platform for importers, brand owners, procurement and R&amp;D teams. Check compatibility against approved
          records, plan an OEM project, read quality documents and talk to engineering. Every technical statement comes from
          an approved KOKEN record.
        </p>
        <div className="hubActions">
          {user ? (
            <>
              <Link className="linkButton primary" href={staff ? "/partner/admin" : verified ? "/partner/portal" : "/partner/verification"}>
                {staff ? "Open staff workspace" : verified ? "Open partner portal" : "Continue verification"}
              </Link>
              <Link className="linkButton light" href="/">kokenstick.com</Link>
            </>
          ) : (
            <>
              <Link className="linkButton primary" href="/partner/register">Create a business account</Link>
              <Link className="linkButton light" href="/partner/login">Sign in</Link>
            </>
          )}
        </div>
        <p className="hubSmall">{published} approved capability record(s) published. Synthetic development data until an administrator replaces it.</p>
      </header>

      <section className="hubGrid">
        {MODULES.map((module) => (
          <Card key={module.title} title={module.title}>
            <p>{module.body}</p>
            <Link href={user ? module.href : "/partner/login"} className="hubLinkButton">
              {user ? "Open" : "Sign in to open"} →
            </Link>
          </Card>
        ))}
      </section>

      <section className="hubWide">
        <h2>How access works</h2>
        <ol className="hubSteps">
          <li><strong>Register your company.</strong> Name, country, registration number and a legal contact.</li>
          <li><strong>Business verification.</strong> The compliance team reviews the record before technical tools open.</li>
          <li><strong>Use the technical tools.</strong> Compatibility, projects, capacity, documents and the assistant.</li>
          <li><strong>Talk to engineering.</strong> Ask a question or request a consultation. A named person replies.</li>
        </ol>
        <p className="hubSmall">
          This platform is for legitimate business use. It does not advertise tobacco products, offer purchase incentives or
          recommend products to consumers. HNB products are for adults only and are not risk free.
        </p>
      </section>
    </div>
  );
}
