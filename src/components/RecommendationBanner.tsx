"use client";

import Link from "next/link";
import {
  CheckCircle2,
  AlertTriangle,
  BookmarkPlus,
  FileDown,
  ArrowRight,
  Layers,
  Globe,
  TrendingDown,
  Copy,
  Check,
} from "lucide-react";
import { useState } from "react";
import { formatInr } from "@/lib/format";
import type { EstimateResponse } from "@/lib/types";

interface RecommendationBannerProps {
  estimate: EstimateResponse;
  onSave?: () => void;
  onExportPdf: () => void;
  showSaveButton?: boolean;
}

const SERVICE_BADGE_STYLE: Record<string, string> = {
  IaaS: "bg-indigo-100 text-indigo-800 border-indigo-200",
  PaaS: "bg-blue-100 text-blue-800 border-blue-200",
  SaaS: "bg-emerald-100 text-emerald-800 border-emerald-200",
};

const DEPLOY_BADGE_STYLE: Record<string, string> = {
  "Public Cloud": "bg-sky-100 text-sky-800 border-sky-200",
  "Private Cloud": "bg-slate-200 text-slate-800 border-slate-300",
  "Hybrid Cloud": "bg-amber-100 text-amber-800 border-amber-200",
  "Community Cloud": "bg-purple-100 text-purple-800 border-purple-200",
};

export function RecommendationBanner({
  estimate,
  onSave,
  onExportPdf,
  showSaveButton = true,
}: RecommendationBannerProps) {
  const { recommendation, workloadSummary } = estimate;
  const [copiedCurl, setCopiedCurl] = useState(false);

  async function copyCurl() {
    const payload = {
      name: workloadSummary.name,
      users: workloadSummary.users,
      trafficCurve: workloadSummary.trafficCurve,
      storageGb: workloadSummary.storageGb,
      dataOutGb: workloadSummary.dataOutGb,
      osControlNeeded: workloadSummary.osControlNeeded,
      dataMustStayOnCampus: workloadSummary.dataMustStayOnCampus,
      sharedWithPartnerOrgs: workloadSummary.sharedWithPartnerOrgs,
      workloadType: workloadSummary.workloadType,
      selectedVmSize: workloadSummary.selectedVmSize,
    };
    const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
    const cmd = `curl -X POST ${origin}/api/estimate -H "Content-Type: application/json" -d '${JSON.stringify(payload)}'`;
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedCurl(true);
      setTimeout(() => setCopiedCurl(false), 1800);
    } catch {
      // Clipboard unavailable in some environments.
    }
  }

  return (
    <section className="cw-card overflow-hidden">
      {/* Dark top header */}
      <div className="bg-slate-900 text-white px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-blue-300">
            Recommendation Engine Output · Transparent Rule Match
          </div>
          <h2 className="text-lg sm:text-xl font-bold mt-0.5 tracking-tight">
            {workloadSummary.name}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void copyCurl()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
          >
            {copiedCurl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedCurl ? "Copied cURL" : "Copy API cURL"}
          </button>
          <button
            type="button"
            onClick={onExportPdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-white transition-colors cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5" />
            Export PDF
          </button>
          {showSaveButton && onSave && (
            <button
              type="button"
              onClick={onSave}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              Save &amp; Share
            </button>
          )}
        </div>
      </div>

      {/* 3 recommendation columns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        {/* Service Model */}
        <div className="p-5 sm:p-6 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <Layers className="w-3.5 h-3.5" />
              Service Model
            </span>
            <Link
              href="/how-we-decide#service-rules"
              className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 transition-colors"
            >
              Rule {recommendation.serviceModelRuleId}
            </Link>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`text-2xl font-bold px-3 py-1 rounded-xl border ${
                SERVICE_BADGE_STYLE[recommendation.serviceModel] ?? ""
              }`}
            >
              {recommendation.serviceModel}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            {recommendation.serviceModelReason}
          </p>
        </div>

        {/* Deployment Model */}
        <div className="p-5 sm:p-6 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <Globe className="w-3.5 h-3.5" />
              Deployment Model
            </span>
            <Link
              href="/how-we-decide#deployment-rules"
              className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 transition-colors"
            >
              Rule {recommendation.deploymentModelRuleId}
            </Link>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`text-xl font-bold px-3 py-1.5 rounded-xl border ${
                DEPLOY_BADGE_STYLE[recommendation.deploymentModel] ?? ""
              }`}
            >
              {recommendation.deploymentModel}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            {recommendation.deploymentModelReason}
          </p>
        </div>

        {/* Lowest Monthly Cost Spotlight */}
        <div className="p-5 sm:p-6 space-y-2.5 bg-emerald-50/40">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-800">
              <TrendingDown className="w-3.5 h-3.5" />
              Lowest Monthly TCO
            </span>
            <span className="text-[11px] font-medium text-emerald-700">30-day month</span>
          </div>
          <div className="text-3xl font-bold font-mono tabular-nums text-emerald-900">
            {formatInr(recommendation.cheapestMonthlyTotal)}
            <span className="text-xs font-sans font-normal text-emerald-700 ml-1">/mo</span>
          </div>
          <div className="text-xs sm:text-sm font-medium text-slate-700">
            {recommendation.cheapestCostOptionLabel}
          </div>
          <Link
            href="/how-we-decide"
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-900 pt-1"
          >
            Inspect every rule on How We Decide
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Warnings & Insights Strip */}
      {(recommendation.warnings.length > 0 || recommendation.insights.length > 0) && (
        <div className="px-5 sm:px-6 py-4 bg-slate-50 border-t border-slate-200 space-y-2">
          {recommendation.warnings.map((w, idx) => (
            <div
              key={`w-${idx}`}
              className="flex items-start gap-2 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2"
            >
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{w}</span>
            </div>
          ))}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            {recommendation.insights.map((ins, idx) => (
              <div
                key={`i-${idx}`}
                className="flex items-start gap-2 text-xs text-slate-700 bg-white border border-slate-200 rounded-lg px-3 py-2"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <span>{ins}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
