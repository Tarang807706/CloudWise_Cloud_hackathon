import { notFound } from "next/navigation";
import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { getScenarioById, isDatabaseConfigured } from "@/lib/db";
import { ScenarioDetailView } from "@/components/ScenarioDetailView";

export const dynamic = "force-dynamic";

interface ScenarioPageProps {
  params: Promise<{ id: string }>;
}

export default async function ScenarioPage({ params }: ScenarioPageProps) {
  const { id } = await params;

  if (!isDatabaseConfigured()) {
    return (
      <div className="cw-card p-6 border-amber-200 bg-amber-50/70 space-y-2 max-w-2xl mx-auto">
        <div className="flex items-center gap-2 text-amber-900 font-semibold">
          <AlertCircle className="w-5 h-5 text-amber-600" />
          Database not configured
        </div>
        <p className="text-sm text-amber-800">
          Set <code className="font-mono font-semibold">DATABASE_URL</code> to your Neon or Supabase Postgres database to view saved scenario <code className="font-mono">{id}</code>.
        </p>
        <Link href="/" className="inline-block text-xs font-semibold text-blue-700 hover:underline pt-1">
          ← Back to Advisor
        </Link>
      </div>
    );
  }

  const scenario = await getScenarioById(id);
  if (!scenario) {
    notFound();
  }

  return <ScenarioDetailView scenario={scenario} />;
}
