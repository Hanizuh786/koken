import { redirect } from "next/navigation";
import { isVerified, requireUser } from "@/lib/auth";
import { isStaff } from "@/lib/rbac";
import HubShell from "@/components/hub/HubShell";
import AssistantChat from "@/components/hub/AssistantChat";
import { SUGGESTED_QUESTIONS } from "@/lib/ai";

export const dynamic = "force-dynamic";

export default async function AssistantPage() {
  const user = await requireUser();
  if (isStaff(user.roles)) redirect("/partner/admin/content");
  if (!isVerified(user)) redirect("/partner/verification");

  return (
    <HubShell user={user} eyebrow="Technical assistant" title="Answers from approved documents">
      <AssistantChat suggestions={SUGGESTED_QUESTIONS} />
    </HubShell>
  );
}
