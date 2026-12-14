import type { Metadata } from "next";
import { pageMeta } from "@/lib/site";

export const metadata: Metadata = {
  ...pageMeta({
    title: "Partner Hub: HNB technical evaluation and onboarding",
    description:
      "Verified-business portal for HNB manufacturing: capabilities, compatibility checks, OEM project planning, technical documents and engineering contact.",
    path: "/partner",
  }),
  robots: { index: true, follow: true },
};

export default function PartnerLayout({ children }: { children: React.ReactNode }) {
  return <div className="hubRoot">{children}</div>;
}
