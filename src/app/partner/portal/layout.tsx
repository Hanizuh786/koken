import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";

// Portal pages are private. Keep them out of search results and out of the sitemap.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  return children;
}
