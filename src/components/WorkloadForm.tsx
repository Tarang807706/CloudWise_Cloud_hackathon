"use client";

import { useState } from "react";
import {
  Sparkles,
  Zap,
  Server,
  ShieldCheck,
  Building2,
  Activity,
  RotateCcw,
  Loader2,
  ClipboardPaste,
} from "lucide-react";
import { WORKLOAD_TEMPLATES } from "@/lib/templates";
import type { VmSelection, WorkloadInput, WorkloadType } from "@/lib/types";

interface WorkloadFormProps {
  value: WorkloadInput;
  onChange: (next: WorkloadInput) => void;
  onRunEstimate: () => void;
  loading?: boolean;
  error?: string | null;
}

export function WorkloadForm({
  value,
  onChange,
  onRunEstimate,
  loading = false,
  error = null,
}: WorkloadFormProps) {
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiNote, setAiNote] = useState<{ engine: string; text: string } | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [csvOpen, setCsvOpen] = useState(false);
  const [csvText, setCsvText] = useState("");

  const peak = Math.max(...value.trafficCurve);
  const avg = value.trafficCurve.reduce((s, v) => s + v, 0) / 24;
  const burst = avg > 0 ? peak / avg : 1;

  function updateField<K extends keyof WorkloadInput>(key: K, fieldVal: WorkloadInput[K]) {
    onChange({ ...value, [key]: fieldVal });
  }

  function updateHour(hour: number, raw: string) {
    const num = Math.max(0, Number(raw));
    const next = [...value.trafficCurve];
    next[hour] = Number.isFinite(num) ? num : 0;
    onChange({ ...value, trafficCurve: next });
  }

  function scaleCurve(factor: number) {
    const next = value.trafficCurve.map((v) => Math.max(0, Math.round(v * factor)));
    onChange({ ...value, trafficCurve: next });
  }

  function flattenCurve() {
    const flat = Math.max(10, Math.round(avg));
    onChange({ ...value, trafficCurve: Array.from({ length: 24 }, () => flat) });
  }

  function applyCsv() {
    const parts = csvText
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map(Number);
    if (parts.length !== 24 || parts.some((n) => !Number.isFinite(n) || n < 0)) {
      setAiError("Paste exactly 24 non-negative numbers separated by commas or spaces.");
      return;
    }
    setAiError(null);
    onChange({ ...value, trafficCurve: parts });
    setCsvOpen(false);
    setCsvText("");
  }

  function applyCampus800Stress() {
    onChange({
      ...value,
      name: "800-Student Live Exam Surge",
      users: 800,
      trafficCurve: [
        20, 15, 10, 10, 12, 25, 60, 140, 420, 800, 760, 540, 320, 480, 690, 580,
        290, 160, 110, 90, 75, 55, 35, 22,
      ],
      workloadType: "web-api",
    });
  }

  async function handleAiParse() {
    if (aiPrompt.trim().length < 8) {
      setAiError("Write at least a short sentence describing users, traffic, and storage.");
      return;
    }
    setAiLoading(true);
    setAiError(null);
    setAiNote(null);
    try {
      const res = await fetch("/api/ai-parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: aiPrompt }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(data.error || "Could not parse description.");
        return;
      }
      onChange(data.workload);
      setAiNote({
        engine:
          data.engine === "huggingface"
            ? `Hugging Face AI (${data.model})`
            : "Local Rule-Based NLP Parser",
        text: data.explanation,
      });
    } catch {
      setAiError("Network error calling /api/ai-parse.");
    } finally {
      setAiLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* AI Bonus: Plain-English Workload Assistant */}
      <div className="cw-card p-4 sm:p-5 bg-gradient-to-r from-indigo-50/80 via-blue-50/60 to-white border-blue-200/80">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-blue-600 text-white">
              <Sparkles className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Describe your workload in plain English
              </h2>
              <p className="text-xs text-slate-600">
                Auto-fills all fields below (uses free Hugging Face API when configured, or local NLP parser).
              </p>
            </div>
          </div>
          <span className="self-start sm:self-center text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-white border border-blue-200 text-blue-700">
            Optional AI Bonus
          </span>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void handleAiParse();
              }
            }}
            placeholder='e.g. "Food delivery startup for 1200 users, 500 GB storage, 900 GB egress, dinner peak 550 req/s"'
            className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500"
          />
          <button
            type="button"
            onClick={() => void handleAiParse()}
            disabled={aiLoading}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-60 transition-colors shrink-0 cursor-pointer"
          >
            {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            Auto-fill
          </button>
        </div>

        {aiError && (
          <p className="mt-2 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-md px-3 py-1.5">
            {aiError}
          </p>
        )}
        {aiNote && (
          <div className="mt-2 text-xs text-slate-700 bg-white/90 border border-blue-200 rounded-md px-3 py-2 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
            <span className="font-semibold text-blue-700 shrink-0">{aiNote.engine}:</span>
            <span>{aiNote.text}</span>
          </div>
        )}
      </div>

      {/* Main Workload Card */}
      <div className="cw-card p-5 sm:p-6 space-y-6">
        {/* Preset templates */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Quick Templates
            </label>
            <button
              type="button"
              onClick={applyCampus800Stress}
              className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 transition-colors cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5" />
              Simulate 800-User Campus Surge
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {WORKLOAD_TEMPLATES.map((tpl) => {
              const selected = value.name === tpl.workload.name;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => onChange({ ...tpl.workload })}
                  className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                    selected
                      ? "bg-blue-50 border-blue-400 ring-1 ring-blue-300"
                      : "bg-slate-50/70 border-slate-200 hover:bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="text-xs font-semibold text-slate-900 truncate">
                    {tpl.label}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate mt-0.5">
                    {tpl.category}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Core Parameters Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Workload Name
            </label>
            <input
              type="text"
              value={value.name ?? ""}
              onChange={(e) => updateField("name", e.target.value)}
              placeholder="e.g. ABES Startup Portal"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Users
            </label>
            <input
              type="number"
              min={1}
              value={value.users}
              onChange={(e) => updateField("users", Math.max(1, Math.round(Number(e.target.value) || 1)))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Storage (GB)
            </label>
            <input
              type="number"
              min={0}
              value={value.storageGb}
              onChange={(e) => updateField("storageGb", Math.max(0, Number(e.target.value) || 0))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Data-Out (GB/mo)
            </label>
            <input
              type="number"
              min={0}
              value={value.dataOutGb}
              onChange={(e) => updateField("dataOutGb", Math.max(0, Number(e.target.value) || 0))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              IaaS VM Size
            </label>
            <select
              value={value.selectedVmSize ?? "auto"}
              onChange={(e) => updateField("selectedVmSize", e.target.value as VmSelection)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
            >
              <option value="auto">Auto (Cheapest)</option>
              <option value="small">Small (100 req/s, ₹4/hr)</option>
              <option value="medium">Medium (200 req/s, ₹8/hr)</option>
              <option value="large">Large (400 req/s, ₹16/hr)</option>
            </select>
          </div>
        </div>

        {/* Workload type + boolean requirement switches */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Workload Type
            </label>
            <select
              value={value.workloadType ?? "custom"}
              onChange={(e) => updateField("workloadType", e.target.value as WorkloadType)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            >
              <option value="custom">Custom Application</option>
              <option value="web-api">Web App / API</option>
              <option value="erp-crm">Standard ERP / CRM / LMS</option>
              <option value="legacy-os">Legacy OS / Custom Kernel</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => updateField("osControlNeeded", !value.osControlNeeded)}
            aria-pressed={value.osControlNeeded}
            className={`text-left rounded-xl border p-3 transition-all flex items-start gap-2.5 cursor-pointer ${
              value.osControlNeeded
                ? "bg-blue-50 border-blue-400 ring-1 ring-blue-200"
                : "bg-white border-slate-200 hover:border-slate-300"
            }`}
          >
            <Server
              className={`w-4 h-4 mt-0.5 shrink-0 ${
                value.osControlNeeded ? "text-blue-700" : "text-slate-400"
              }`}
            />
            <div>
              <div className="text-xs font-semibold text-slate-900">
                OS-Level Control Needed
              </div>
              <div className="text-[11px] text-slate-500">
                {value.osControlNeeded ? "Yes — forces IaaS (SM-1)" : "No — allows PaaS / SaaS"}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => updateField("dataMustStayOnCampus", !value.dataMustStayOnCampus)}
            aria-pressed={value.dataMustStayOnCampus}
            className={`text-left rounded-xl border p-3 transition-all flex items-start gap-2.5 cursor-pointer ${
              value.dataMustStayOnCampus
                ? "bg-emerald-50 border-emerald-400 ring-1 ring-emerald-200"
                : "bg-white border-slate-200 hover:border-slate-300"
            }`}
          >
            <ShieldCheck
              className={`w-4 h-4 mt-0.5 shrink-0 ${
                value.dataMustStayOnCampus ? "text-emerald-700" : "text-slate-400"
              }`}
            />
            <div>
              <div className="text-xs font-semibold text-slate-900">
                Data Must Stay On Campus
              </div>
              <div className="text-[11px] text-slate-500">
                {value.dataMustStayOnCampus
                  ? "Yes — Private or Hybrid"
                  : "No — Public Cloud eligible"}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              updateField("sharedWithPartnerOrgs", !(value.sharedWithPartnerOrgs ?? false))
            }
            aria-pressed={value.sharedWithPartnerOrgs ?? false}
            className={`text-left rounded-xl border p-3 transition-all flex items-start gap-2.5 cursor-pointer ${
              value.sharedWithPartnerOrgs
                ? "bg-purple-50 border-purple-400 ring-1 ring-purple-200"
                : "bg-white border-slate-200 hover:border-slate-300"
            }`}
          >
            <Building2
              className={`w-4 h-4 mt-0.5 shrink-0 ${
                value.sharedWithPartnerOrgs ? "text-purple-700" : "text-slate-400"
              }`}
            />
            <div>
              <div className="text-xs font-semibold text-slate-900">
                Shared With Partner Orgs
              </div>
              <div className="text-[11px] text-slate-500">
                {value.sharedWithPartnerOrgs
                  ? "Yes — Community Cloud (DM-1)"
                  : "No — single organisation"}
              </div>
            </div>
          </button>
        </div>

        {/* 24-Hour Traffic Curve Editor */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-blue-700" />
              <h3 className="text-sm font-semibold text-slate-900">
                24-Hour Traffic Curve (req/s)
              </h3>
              <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-slate-600 ml-2">
                <span className="px-2 py-0.5 rounded bg-slate-100">
                  Peak {Math.round(peak)} req/s
                </span>
                <span className="px-2 py-0.5 rounded bg-slate-100">
                  Avg {Math.round(avg)} req/s
                </span>
                <span
                  className={`px-2 py-0.5 rounded ${
                    burst >= 2 ? "bg-amber-100 text-amber-800" : "bg-emerald-50 text-emerald-700"
                  }`}
                >
                  Burst {burst.toFixed(2)}×
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => scaleCurve(0.5)}
                className="px-2 py-1 rounded-md text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              >
                0.5×
              </button>
              <button
                type="button"
                onClick={() => scaleCurve(1.5)}
                className="px-2 py-1 rounded-md text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              >
                1.5×
              </button>
              <button
                type="button"
                onClick={() => scaleCurve(2)}
                className="px-2 py-1 rounded-md text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              >
                2×
              </button>
              <button
                type="button"
                onClick={flattenCurve}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Flatten
              </button>
              <button
                type="button"
                onClick={() => setCsvOpen((prev) => !prev)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
              >
                <ClipboardPaste className="w-3 h-3" />
                Paste 24 CSV
              </button>
            </div>
          </div>

          {csvOpen && (
            <div className="flex flex-col sm:flex-row gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
              <input
                type="text"
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder="10, 12, 15, ... (24 hourly req/s values)"
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono"
              />
              <button
                type="button"
                onClick={applyCsv}
                className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
              >
                Apply Curve
              </button>
            </div>
          )}

          {/* Mini visual sparkbar preview */}
          <div className="grid grid-cols-12 sm:grid-cols-24 gap-1 h-14 items-end bg-slate-50 rounded-xl border border-slate-200 p-2">
            {value.trafficCurve.map((val, h) => {
              const heightPct = peak > 0 ? Math.max(6, Math.round((val / peak) * 100)) : 6;
              return (
                <div
                  key={h}
                  className="h-full flex flex-col justify-end items-center group"
                  title={`${h.toString().padStart(2, "0")}:00 → ${val} req/s`}
                >
                  <div
                    style={{ height: `${heightPct}%` }}
                    className={`w-full rounded-t-sm transition-all ${
                      val === peak && peak > 0
                        ? "bg-rose-500"
                        : val >= avg * 1.35
                        ? "bg-amber-500"
                        : "bg-blue-600/80"
                    }`}
                  />
                </div>
              );
            })}
          </div>

          {/* 24 editable numeric inputs */}
          <div className="grid grid-cols-4 sm:grid-cols-8 lg:grid-cols-12 gap-2">
            {value.trafficCurve.map((val, h) => (
              <label key={h} className="block">
                <span className="block text-[10px] font-mono text-slate-500 mb-0.5">
                  {h.toString().padStart(2, "0")}h
                </span>
                <input
                  type="number"
                  min={0}
                  value={val}
                  onChange={(e) => updateHour(h, e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-2 py-1 text-xs font-mono tabular-nums text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                />
              </label>
            ))}
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <p className="text-xs text-slate-500">
            Evaluated live using <code className="font-mono text-slate-700">POST /api/estimate</code> with official Page 1 parameters (70% target, min 1, 1h scale-up delay).
          </p>
          <button
            type="button"
            onClick={onRunEstimate}
            disabled={loading}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 transition-colors shadow-sm cursor-pointer"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            Run CloudWise Advisor
          </button>
        </div>
      </div>
    </div>
  );
}
