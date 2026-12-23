"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowLeft,
  Copy,
  Check,
  Scale,
  Edit3,
  Trash2,
  Clock,
  User as UserIcon,
} from "lucide-react";
import { formatDateTime } from "@/lib/format";
import { exportScenarioPdf } from "@/lib/pdf-export";
import type { SavedScenarioRecord } from "@/lib/types";
import { RecommendationBanner } from "@/components/RecommendationBanner";
import { CostComparisonSection } from "@/components/CostComparisonSection";
import { ElasticitySection } from "@/components/ElasticitySection";
import { MixedAndBreakEvenSection } from "@/components/MixedAndBreakEvenSection";

interface ScenarioDetailViewProps {
  scenario: SavedScenarioRecord;
}

export function ScenarioDetailView({ scenario }: ScenarioDetailViewProps) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/scenario/${scenario.id}`
      : `/scenario/${scenario.id}`;

  async function copyShareLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  }

  async function handleDelete() {
    if (!confirm(`Delete saved scenario "${scenario.name}"?`)) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/scenarios/${scenario.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        setDeleteError(data.error || "Could not delete scenario.");
        return;
      }
      router.push("/scenarios");
      router.refresh();
    } catch {
      setDeleteError("Network error while deleting scenario.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="cw-card p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <Link
              href="/scenarios"
              className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              All saved scenarios
            </Link>
            <span>·</span>
            <span className="font-mono font-semibold text-slate-700">{scenario.id}</span>
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {formatDateTime(scenario.createdAt)}
            </span>
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              <UserIcon className="w-3.5 h-3.5" />
              {scenario.ownerName || "Guest"}
            </span>
          </div>
          {scenario.description && (
            <p className="text-sm text-slate-600">{scenario.description}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void copyShareLink()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? "Link Copied" : "Copy Share Link"}
          </button>
          <Link
            href={`/?scenario=${scenario.id}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
          >
            <Edit3 className="w-3.5 h-3.5" />
            Remix in Advisor
          </Link>
          <Link
            href={`/compare?a=${scenario.id}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-xs font-semibold text-white"
          >
            <Scale className="w-3.5 h-3.5" />
            Compare with Another
          </Link>
          <button
            type="button"
            disabled={deleting}
            onClick={() => void handleDelete()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-semibold text-rose-700 disabled:opacity-60 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete
          </button>
        </div>
      </div>

      {deleteError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
          {deleteError}
        </div>
      )}

      <RecommendationBanner
        estimate={scenario.estimate}
        showSaveButton={false}
        onExportPdf={() => exportScenarioPdf(scenario.estimate, shareUrl)}
      />

      <CostComparisonSection estimate={scenario.estimate} />
      <ElasticitySection estimate={scenario.estimate} />
      <MixedAndBreakEvenSection estimate={scenario.estimate} />
    </div>
  );
}
