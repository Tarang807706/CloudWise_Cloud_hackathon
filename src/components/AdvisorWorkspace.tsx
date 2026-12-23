"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CloudLightning, ShieldCheck, Layers, Sliders } from "lucide-react";
import { SYSTEM_PARAMS } from "@/config/cloudwise";
import { exportScenarioPdf } from "@/lib/pdf-export";
import type { EstimateResponse, WorkloadInput } from "@/lib/types";
import { WorkloadForm } from "@/components/WorkloadForm";
import { RecommendationBanner } from "@/components/RecommendationBanner";
import { CostComparisonSection } from "@/components/CostComparisonSection";
import { ElasticitySection } from "@/components/ElasticitySection";
import { MixedAndBreakEvenSection } from "@/components/MixedAndBreakEvenSection";
import { SaveScenarioModal } from "@/components/SaveScenarioModal";

interface AdvisorWorkspaceProps {
  initialWorkload: WorkloadInput;
  initialEstimate: EstimateResponse;
}

export function AdvisorWorkspace({
  initialWorkload,
  initialEstimate,
}: AdvisorWorkspaceProps) {
  const [workload, setWorkload] = useState<WorkloadInput>(initialWorkload);
  const [estimate, setEstimate] = useState<EstimateResponse>(initialEstimate);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);
  const firstRender = useRef(true);

  const callEstimateApi = useCallback(async (input: WorkloadInput) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/estimate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid workload parameters.");
        return;
      }
      setEstimate(data as EstimateResponse);
    } catch {
      setError("Network error while calling POST /api/estimate.");
    } finally {
      setLoading(false);
    }
  }, []);

  // Debounced automatic recalculation via the real REST API as inputs change.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const timer = setTimeout(() => {
      void callEstimateApi(workload);
    }, 320);
    return () => clearTimeout(timer);
  }, [workload, callEstimateApi]);

  return (
    <div className="space-y-6">
      {/* Compact Hero Header */}
      <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-blue-950 text-white p-6 sm:p-7 border border-slate-800 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-blue-500/20 text-blue-200 border border-blue-400/30">
              <CloudLightning className="w-3.5 h-3.5" />
              Cloud Hackathon 2026 · Problem 2 · CloudWise
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Decide how to run your startup workload on the cloud
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Get a transparent service &amp; deployment recommendation, compare monthly costs on the official ABES Cloud rate card, optimize reserved + on-demand mixes, and simulate 24-hour auto-scaling with scale-up delay SLA tracking.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 shrink-0 text-center">
            <div className="rounded-xl bg-white/10 border border-white/10 px-3 py-2.5">
              <Sliders className="w-4 h-4 text-blue-300 mx-auto mb-1" />
              <div className="font-mono font-bold text-base">
                {Math.round(SYSTEM_PARAMS.targetUtilisation * 100)}%
              </div>
              <div className="text-[10px] text-slate-300">Target Util.</div>
            </div>
            <div className="rounded-xl bg-white/10 border border-white/10 px-3 py-2.5">
              <Layers className="w-4 h-4 text-emerald-300 mx-auto mb-1" />
              <div className="font-mono font-bold text-base">
                {SYSTEM_PARAMS.minInstances}
              </div>
              <div className="text-[10px] text-slate-300">Min Inst.</div>
            </div>
            <div className="rounded-xl bg-white/10 border border-white/10 px-3 py-2.5">
              <ShieldCheck className="w-4 h-4 text-amber-300 mx-auto mb-1" />
              <div className="font-mono font-bold text-base">
                {SYSTEM_PARAMS.scaleUpDelayHours} hr
              </div>
              <div className="text-[10px] text-slate-300">Scale Delay</div>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Workload Form */}
      <WorkloadForm
        value={workload}
        onChange={setWorkload}
        onRunEstimate={() => void callEstimateApi(workload)}
        loading={loading}
        error={error}
      />

      {/* Output Dashboard */}
      <RecommendationBanner
        estimate={estimate}
        onSave={() => setSaveOpen(true)}
        onExportPdf={() => exportScenarioPdf(estimate)}
      />

      <CostComparisonSection estimate={estimate} />

      <ElasticitySection estimate={estimate} />

      <MixedAndBreakEvenSection estimate={estimate} />

      <SaveScenarioModal
        open={saveOpen}
        workload={workload}
        onClose={() => setSaveOpen(false)}
      />
    </div>
  );
}
