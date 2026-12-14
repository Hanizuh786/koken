import { redirect } from "next/navigation";
import { isVerified, requireUser } from "@/lib/auth";
import { isStaff } from "@/lib/rbac";
import HubShell from "@/components/hub/HubShell";
import ProjectWizard from "@/components/hub/ProjectWizard";
import { Notice } from "@/components/hub/ui";
import { saveProjectDraftAction, submitProjectAction } from "../../actions";

export const dynamic = "force-dynamic";

const CATEGORIES = ["Private label", "OEM", "Bulk supply", "Granules supply", "Device programme"];
const SERVICES = ["Stick production", "Granules manufacturing", "Flavour development", "Packaging", "Artwork support", "Export documentation"];

export default async function NewProjectPage({ searchParams }: { searchParams: { error?: string } }) {
  const user = await requireUser();
  if (isStaff(user.roles)) redirect("/partner/admin/work");
  if (!isVerified(user)) redirect("/partner/verification");

  return (
    <HubShell user={user} eyebrow="OEM project planner" title="Build a project brief">
      {searchParams.error && <Notice tone="bad">{searchParams.error}</Notice>}
      <ProjectWizard save={saveProjectDraftAction} submit={submitProjectAction} categories={CATEGORIES} services={SERVICES} />
    </HubShell>
  );
}
