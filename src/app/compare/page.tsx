import { isDatabaseConfigured, listScenarios } from "@/lib/db";
import { WORKLOAD_TEMPLATES } from "@/lib/templates";
import { runCloudWiseEstimate } from "@/lib/engine";
import { CompareClient, type ComparableItem } from "@/components/CompareClient";

export const dynamic = "force-dynamic";

interface ComparePageProps {
  searchParams: Promise<{ a?: string; b?: string }>;
}

export default async function ComparePage({ searchParams }: ComparePageProps) {
  const params = await searchParams;
  const dbConfigured = isDatabaseConfigured();
  const savedItems: ComparableItem[] = [];

  if (dbConfigured) {
    try {
      const saved = await listScenarios(undefined, 50);
      for (const s of saved) {
        savedItems.push({
          key: `saved:${s.id}`,
          label: `${s.name} (${s.id})`,
          source: "saved",
          estimate: s.estimate,
        });
      }
    } catch {
      // Fallback gracefully to templates if DB temporarily unreachable.
    }
  }

  const templateItems: ComparableItem[] = WORKLOAD_TEMPLATES.map((tpl) => ({
    key: `tpl:${tpl.id}`,
    label: `Template: ${tpl.label}`,
    source: "template",
    estimate: runCloudWiseEstimate(tpl.workload),
  }));

  const items = [...savedItems, ...templateItems];

  let initialKeyA = savedItems[0]?.key ?? templateItems[0].key;
  let initialKeyB = savedItems[1]?.key ?? templateItems[1].key;

  if (params.a) {
    const match = items.find((i) => i.key === `saved:${params.a}` || i.key === `tpl:${params.a}`);
    if (match) initialKeyA = match.key;
  }
  if (params.b) {
    const match = items.find((i) => i.key === `saved:${params.b}` || i.key === `tpl:${params.b}`);
    if (match) initialKeyB = match.key;
  }

  return (
    <CompareClient
      items={items}
      initialKeyA={initialKeyA}
      initialKeyB={initialKeyB}
      dbConfigured={dbConfigured}
      savedCount={savedItems.length}
    />
  );
}
