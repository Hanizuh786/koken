import Link from "next/link";
import { isStaff } from "@/lib/rbac";
import type { CurrentUser } from "@/lib/auth";

const PARTNER_NAV = [
  { href: "/partner/portal", label: "Overview" },
  { href: "/partner/portal/projects", label: "OEM projects" },
  { href: "/partner/portal/compatibility", label: "Compatibility" },
  { href: "/partner/portal/capacity", label: "Capacity planner" },
  { href: "/partner/portal/documents", label: "Documents" },
  { href: "/partner/portal/assistant", label: "Technical assistant" },
  { href: "/partner/portal/inquiries", label: "Inquiries and meetings" },
  { href: "/partner/portal/settings", label: "Company settings" },
];

const STAFF_NAV = [
  { href: "/partner/admin", label: "Overview and verification" },
  { href: "/partner/admin/work", label: "Projects and inquiries" },
  { href: "/partner/admin/content", label: "Capabilities, documents, knowledge" },
];

export default function HubShell({ user, children, title, eyebrow }: { user: CurrentUser; children: React.ReactNode; title: string; eyebrow?: string }) {
  const staff = isStaff(user.roles);
  const nav = staff ? STAFF_NAV : PARTNER_NAV;
  return (
    <div className="hubShell">
      <aside className="hubSide">
        <Link href="/partner" className="hubBrand">KOKEN <span>Partner Hub</span></Link>
        <nav aria-label="Partner hub">
          {nav.map((item) => (
            <Link key={item.href} href={item.href}>{item.label}</Link>
          ))}
        </nav>
        <div className="hubSideFoot">
          <span>{user.organization?.name ?? "KOKEN staff"}</span>
          <span className="hubWho">{user.name} · {staff ? "Staff" : user.organization?.verificationStatus === "VERIFIED" ? "Verified partner" : "Unverified"}</span>
          <form action="/api/partner/session/logout" method="post">
            <button type="submit" className="hubLinkButton">Sign out</button>
          </form>
          <Link href="/">Back to kokenstick.com</Link>
        </div>
      </aside>
      <div className="hubMain">
        <header className="hubTop">
          <div>
            {eyebrow && <p className="eyebrow">{eyebrow}</p>}
            <h1>{title}</h1>
          </div>
          {user.organization && <span className="hubOrgTag">{user.organization.name}</span>}
        </header>
        <div className="hubBody">{children}</div>
        <footer className="hubFoot">
          <p>B2B technical evaluation platform. Not consumer advertising. HNB products are for adults only and are not risk free. Rules differ by country.</p>
        </footer>
      </div>
    </div>
  );
}
