"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRfq } from "./RfqProvider";
import { company } from "@/lib/site";

const whatsappUrl = `https://wa.me/${company.quoteWhatsApp[0].number}?text=${encodeURIComponent("Hello KOKEN team, I would like to request a bulk manufacturing quote.")}`;

// Fixed bar on phones only (hidden by CSS above 760px). It keeps the two lead actions one tap away on every page.
export default function MobileActionBar() {
  const { count } = useRfq();
  const pathname = usePathname();
  if (pathname === "/quote") return null;
  return (
    <div className="mobileActionBar" aria-label="Contact actions">
      <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="linkButton light">WhatsApp</a>
      <Link href="/quote" className="linkButton primary">Request quote{count > 0 ? ` (${count})` : ""}</Link>
    </div>
  );
}
