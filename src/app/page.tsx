import { DEFAULT_TEMPLATE, getTemplateById } from "@/lib/templates";
import { runCloudWiseEstimate } from "@/lib/engine";
import { getScenarioById, isDatabaseConfigured } from "@/lib/db";
import { AdvisorWorkspace } from "@/components/AdvisorWorkspace";
import type { WorkloadInput } from "@/lib/types";

export const dynamic = "force-dynamic";

interface HomePageProps {
  searchParams: Promise<{ template?: string; scenario?: string }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  let initialWorkload: WorkloadInput = DEFAULT_TEMPLATE.workload;

  if (params.scenario && isDatabaseConfigured()) {
    try {
      const saved = await getScenarioById(params.scenario);
      if (saved) {
        initialWorkload = saved.workload;
      }
    } catch {
      // Fallback cleanly to default template if lookup fails.
    }
  } else if (params.template) {
    const tpl = getTemplateById(params.template);
    if (tpl) {
      initialWorkload = tpl.workload;
    }
  }

  const initialEstimate = runCloudWiseEstimate(initialWorkload);

  return (
    <AdvisorWorkspace
      initialWorkload={initialWorkload}
      initialEstimate={initialEstimate}
    />
  );
}
