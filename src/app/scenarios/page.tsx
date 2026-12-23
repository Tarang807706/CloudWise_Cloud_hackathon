import Link from "next/link";
import { Database, Plus, Scale, ExternalLink, AlertCircle, Clock } from "lucide-react";
import { isDatabaseConfigured, listScenarios } from "@/lib/db";
import { formatDateTime, formatInr } from "@/lib/format";
import type { SavedScenarioRecord } from "@/lib/types";

export const dynamic = "force-dynamic";

interface ScenariosPageProps {
  searchParams: Promise<{ q?: string }>;
}

export default async function ScenariosPage({ searchParams }: ScenariosPageProps) {
  const params = await searchParams;
  const query = params.q?.trim() ?? "";
  const dbReady = isDatabaseConfigured();
  let scenarios: SavedScenarioRecord[] = [];
  let loadError: string | null = null;

  if (dbReady) {
    try {
      scenarios = await listScenarios(query || undefined, 60);
    } catch (err) {
      loadError = err instanceof Error ? err.message : "Database query failed.";
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-blue-700 text-xs font-semibold uppercase tracking-wider">
            <Database className="w-4 h-4" />
            Cloud Database Library
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight mt-1">
            Saved Scenarios
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Every scenario saved in Neon/Supabase Postgres gets a permanent shareable link (<code className="font-mono text-xs bg-slate-200/70 px-1.5 py-0.5 rounded">/scenario/&#123;id&#125;</code>).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/compare"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
          >
            <Scale className="w-4 h-4" />
            Compare Any Two
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-xs font-semibold text-white"
          >
            <Plus className="w-4 h-4" />
            New Scenario
          </Link>
        </div>
      </div>

      {!dbReady ? (
        <div className="cw-card p-6 border-amber-200 bg-amber-50/70 space-y-2">
          <div className="flex items-center gap-2 text-amber-900 font-semibold text-sm">
            <AlertCircle className="w-5 h-5 text-amber-600" />
            Cloud database not connected yet
          </div>
          <p className="text-xs sm:text-sm text-amber-800 leading-relaxed">
            CloudWise is strictly stateless — nothing is saved in server memory or local disk. To enable persistent scenarios, set <code className="font-mono font-semibold">DATABASE_URL</code> to a free <strong>Neon Postgres</strong> or <strong>Supabase Postgres</strong> database and run <code className="font-mono font-semibold">npm run db:init</code>.
          </p>
          <p className="text-xs text-amber-800">
            Meanwhile, the Advisor, REST estimator (<code className="font-mono">POST /api/estimate</code>), AI parser, and preset comparison work immediately.
          </p>
        </div>
      ) : loadError ? (
        <div className="cw-card p-5 border-rose-200 bg-rose-50 text-sm text-rose-800">
          {loadError}
        </div>
      ) : (
        <>
          <form className="flex gap-2" action="/scenarios" method="GET">
            <input
              type="search"
              name="q"
              defaultValue={query}
              placeholder="Search scenarios by name, description, or ID..."
              className="flex-1 max-w-md rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
            >
              Search
            </button>
          </form>

          {scenarios.length === 0 ? (
            <div className="cw-card p-10 text-center space-y-3">
              <Database className="w-10 h-10 text-slate-300 mx-auto" />
              <div className="font-semibold text-slate-800">
                {query ? "No scenarios match your search." : "No saved scenarios yet."}
              </div>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                Run any workload on the Advisor page and click <strong>Save &amp; Share</strong> to persist it to Postgres.
              </p>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800"
              >
                Open Advisor
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {scenarios.map((s) => (
                <div key={s.id} className="cw-card p-5 flex flex-col justify-between gap-4 hover:border-blue-300 transition-colors">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/scenario/${s.id}`}
                        className="font-bold text-slate-900 hover:text-blue-700 transition-colors leading-snug"
                      >
                        {s.name}
                      </Link>
                      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">
                        {s.id}
                      </span>
                    </div>

                    {s.description && (
                      <p className="text-xs text-slate-600 line-clamp-2">{s.description}</p>
                    )}

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200">
                        {s.estimate.recommendation.serviceModel}
                      </span>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                        {s.estimate.recommendation.deploymentModel}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-2 text-xs tabular-nums">
                      <div className="rounded-lg bg-slate-50 p-2">
                        <div className="text-[10px] text-slate-500 uppercase">Cheapest / mo</div>
                        <div className="font-mono font-bold text-slate-900">
                          {formatInr(s.estimate.recommendation.cheapestMonthlyTotal)}
                        </div>
                      </div>
                      <div className="rounded-lg bg-slate-50 p-2">
                        <div className="text-[10px] text-slate-500 uppercase">Peak · SLA Breaches</div>
                        <div className="font-mono font-semibold text-slate-800">
                          {s.estimate.workloadSummary.peakRps} req/s · {s.estimate.elasticity.slaBreachHours}h
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                      <Clock className="w-3 h-3" />
                      {formatDateTime(s.createdAt)}
                    </span>
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/compare?a=${s.id}`}
                        className="text-slate-600 hover:text-blue-700 font-medium"
                      >
                        Compare
                      </Link>
                      <Link
                        href={`/scenario/${s.id}`}
                        className="inline-flex items-center gap-1 text-blue-700 hover:text-blue-900 font-semibold"
                      >
                        Open
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
