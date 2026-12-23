"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { Scale, ArrowRight, Database } from "lucide-react";
import { formatInr, formatInrCompact, formatPct } from "@/lib/format";
import type { EstimateResponse } from "@/lib/types";

export interface ComparableItem {
  key: string;
  label: string;
  source: "saved" | "template";
  estimate: EstimateResponse;
}

interface CompareClientProps {
  items: ComparableItem[];
  initialKeyA: string;
  initialKeyB: string;
  dbConfigured: boolean;
  savedCount: number;
}

export function CompareClient({
  items,
  initialKeyA,
  initialKeyB,
  dbConfigured,
  savedCount,
}: CompareClientProps) {
  const [keyA, setKeyA] = useState(initialKeyA);
  const [keyB, setKeyB] = useState(initialKeyB);

  const itemA = useMemo(() => items.find((i) => i.key === keyA) ?? items[0], [items, keyA]);
  const itemB = useMemo(() => items.find((i) => i.key === keyB) ?? items[1] ?? items[0], [items, keyB]);

  const a = itemA.estimate;
  const b = itemB.estimate;

  const costCompareData = [
    {
      model: "On-Demand IaaS",
      [itemA.label]: Math.round(a.costComparison.onDemandIaas.totalMonthlyCost),
      [itemB.label]: Math.round(b.costComparison.onDemandIaas.totalMonthlyCost),
    },
    {
      model: "Reserved IaaS",
      [itemA.label]: Math.round(a.costComparison.reservedIaas.totalMonthlyCost),
      [itemB.label]: Math.round(b.costComparison.reservedIaas.totalMonthlyCost),
    },
    {
      model: "PaaS",
      [itemA.label]: Math.round(a.costComparison.paas.totalMonthlyCost),
      [itemB.label]: Math.round(b.costComparison.paas.totalMonthlyCost),
    },
    {
      model: "SaaS",
      [itemA.label]: Math.round(a.costComparison.saas.totalMonthlyCost),
      [itemB.label]: Math.round(b.costComparison.saas.totalMonthlyCost),
    },
    {
      model: "On-Premise",
      [itemA.label]: Math.round(a.costComparison.onPremise.totalMonthlyCost),
      [itemB.label]: Math.round(b.costComparison.onPremise.totalMonthlyCost),
    },
    {
      model: "Mixed Plan",
      [itemA.label]: Math.round(a.mixedPlan.totalMonthlyCost),
      [itemB.label]: Math.round(b.mixedPlan.totalMonthlyCost),
    },
  ];

  const trafficCompareData = Array.from({ length: 24 }, (_, h) => ({
    label: `${h.toString().padStart(2, "0")}:00`,
    A: a.workloadSummary.trafficCurve[h],
    B: b.workloadSummary.trafficCurve[h],
  }));

  const metricRows = [
    {
      label: "Service Model",
      valA: `${a.recommendation.serviceModel} (${a.recommendation.serviceModelRuleId})`,
      valB: `${b.recommendation.serviceModel} (${b.recommendation.serviceModelRuleId})`,
      diff: a.recommendation.serviceModel === b.recommendation.serviceModel ? "Same" : "Different",
    },
    {
      label: "Deployment Model",
      valA: `${a.recommendation.deploymentModel} (${a.recommendation.deploymentModelRuleId})`,
      valB: `${b.recommendation.deploymentModel} (${b.recommendation.deploymentModelRuleId})`,
      diff:
        a.recommendation.deploymentModel === b.recommendation.deploymentModel ? "Same" : "Different",
    },
    {
      label: "Lowest Monthly TCO",
      valA: formatInr(a.recommendation.cheapestMonthlyTotal),
      valB: formatInr(b.recommendation.cheapestMonthlyTotal),
      diff: formatInr(b.recommendation.cheapestMonthlyTotal - a.recommendation.cheapestMonthlyTotal),
    },
    {
      label: "On-Demand IaaS / mo",
      valA: formatInr(a.costComparison.onDemandIaas.totalMonthlyCost),
      valB: formatInr(b.costComparison.onDemandIaas.totalMonthlyCost),
      diff: formatInr(
        b.costComparison.onDemandIaas.totalMonthlyCost -
          a.costComparison.onDemandIaas.totalMonthlyCost,
      ),
    },
    {
      label: "PaaS / mo",
      valA: formatInr(a.costComparison.paas.totalMonthlyCost),
      valB: formatInr(b.costComparison.paas.totalMonthlyCost),
      diff: formatInr(b.costComparison.paas.totalMonthlyCost - a.costComparison.paas.totalMonthlyCost),
    },
    {
      label: "Mixed Plan / mo",
      valA: formatInr(a.mixedPlan.totalMonthlyCost),
      valB: formatInr(b.mixedPlan.totalMonthlyCost),
      diff: formatInr(b.mixedPlan.totalMonthlyCost - a.mixedPlan.totalMonthlyCost),
    },
    {
      label: "Users",
      valA: String(a.workloadSummary.users),
      valB: String(b.workloadSummary.users),
      diff: `${b.workloadSummary.users - a.workloadSummary.users >= 0 ? "+" : ""}${
        b.workloadSummary.users - a.workloadSummary.users
      }`,
    },
    {
      label: "Peak / Avg req/s",
      valA: `${a.workloadSummary.peakRps} / ${a.workloadSummary.avgRps}`,
      valB: `${b.workloadSummary.peakRps} / ${b.workloadSummary.avgRps}`,
      diff: `${(b.workloadSummary.burstFactor - a.workloadSummary.burstFactor).toFixed(2)}× burst Δ`,
    },
    {
      label: "Over-Provisioning Waste",
      valA: formatPct(a.elasticity.overProvisioningWastePct),
      valB: formatPct(b.elasticity.overProvisioningWastePct),
      diff: `${(b.elasticity.overProvisioningWastePct - a.elasticity.overProvisioningWastePct).toFixed(1)}%`,
    },
    {
      label: "Money Saved by Scaling",
      valA: formatInr(a.elasticity.moneySavedByScalingMonthly),
      valB: formatInr(b.elasticity.moneySavedByScalingMonthly),
      diff: formatInr(
        b.elasticity.moneySavedByScalingMonthly - a.elasticity.moneySavedByScalingMonthly,
      ),
    },
    {
      label: "SLA Breach Hours",
      valA: `${a.elasticity.slaBreachHours} hr(s)`,
      valB: `${b.elasticity.slaBreachHours} hr(s)`,
      diff: `${b.elasticity.slaBreachHours - a.elasticity.slaBreachHours >= 0 ? "+" : ""}${
        b.elasticity.slaBreachHours - a.elasticity.slaBreachHours
      } hr(s)`,
    },
    {
      label: "On-Premise Break-Even",
      valA: a.breakEven.breakEvenMonths.cheapestCloud
        ? `Month ${a.breakEven.breakEvenMonths.cheapestCloud}`
        : "Never (48m)",
      valB: b.breakEven.breakEvenMonths.cheapestCloud
        ? `Month ${b.breakEven.breakEvenMonths.cheapestCloud}`
        : "Never (48m)",
      diff: "vs cheapest cloud",
    },
  ];

  const savedItems = items.filter((i) => i.source === "saved");
  const templateItems = items.filter((i) => i.source === "template");

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-blue-700 text-xs font-semibold uppercase tracking-wider">
            <Scale className="w-4 h-4" />
            Side-by-Side Evaluator
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight mt-1">
            Compare Two Scenarios
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Pick any two saved scenarios (or built-in templates) to compare recommendations, monthly costs, elasticity waste, SLA breaches, and break-even timelines.
          </p>
        </div>

        <Link
          href="/scenarios"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline"
        >
          <Database className="w-3.5 h-3.5" />
          {dbConfigured ? `${savedCount} saved in Postgres` : "Connect Postgres for saved scenarios"}
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Selector cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="cw-card p-4 border-l-4 border-l-blue-600 space-y-1.5">
          <label className="block text-xs font-bold uppercase tracking-wide text-blue-700">
            Scenario A (Baseline)
          </label>
          <select
            value={keyA}
            onChange={(e) => setKeyA(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          >
            {savedItems.length > 0 && (
              <optgroup label="Saved in Cloud Database">
                {savedItems.map((i) => (
                  <option key={i.key} value={i.key}>
                    {i.label}
                  </option>
                ))}
              </optgroup>
            )}
            <optgroup label="Built-in Templates">
              {templateItems.map((i) => (
                <option key={i.key} value={i.key}>
                  {i.label}
                </option>
              ))}
            </optgroup>
          </select>
        </div>

        <div className="cw-card p-4 border-l-4 border-l-emerald-600 space-y-1.5">
          <label className="block text-xs font-bold uppercase tracking-wide text-emerald-700">
            Scenario B (Comparison)
          </label>
          <select
            value={keyB}
            onChange={(e) => setKeyB(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
          >
            {savedItems.length > 0 && (
              <optgroup label="Saved in Cloud Database">
                {savedItems.map((i) => (
                  <option key={i.key} value={i.key}>
                    {i.label}
                  </option>
                ))}
              </optgroup>
            )}
            <optgroup label="Built-in Templates">
              {templateItems.map((i) => (
                <option key={i.key} value={i.key}>
                  {i.label}
                </option>
              ))}
            </optgroup>
          </select>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="cw-card p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Monthly Cost Comparison (₹/mo)</h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={costCompareData} margin={{ top: 10, right: 8, left: 0, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="model" tick={{ fontSize: 10, fill: "#475569" }} interval={0} />
                <YAxis
                  tickFormatter={(v) => formatInrCompact(Number(v))}
                  tick={{ fontSize: 10, fill: "#475569" }}
                  width={60}
                />
                <Tooltip formatter={(v: number) => formatInr(v)} contentStyle={{ borderRadius: "10px", fontSize: "12px" }} />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <Bar dataKey={itemA.label} fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                <Bar dataKey={itemB.label} fill="#059669" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="cw-card p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">24-Hour Traffic Curve Overlay (req/s)</h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trafficCompareData} margin={{ top: 10, right: 8, left: -12, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#475569" }} interval={2} />
                <YAxis tick={{ fontSize: 10, fill: "#475569" }} />
                <Tooltip contentStyle={{ borderRadius: "10px", fontSize: "12px" }} />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <Line type="monotone" dataKey="A" name={itemA.label} stroke="#1d4ed8" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="B" name={itemB.label} stroke="#059669" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Comparison Table */}
      <div className="cw-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left tabular-nums">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="py-3 px-4">Metric</th>
                <th className="py-3 px-4 text-blue-800">A: {itemA.label}</th>
                <th className="py-3 px-4 text-emerald-800">B: {itemB.label}</th>
                <th className="py-3 px-4 text-slate-600">Delta (B − A)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {metricRows.map((row) => (
                <tr key={row.label} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-4 font-medium text-slate-700">{row.label}</td>
                  <td className="py-2.5 px-4 font-mono text-xs sm:text-sm text-slate-900">
                    {row.valA}
                  </td>
                  <td className="py-2.5 px-4 font-mono text-xs sm:text-sm text-slate-900">
                    {row.valB}
                  </td>
                  <td className="py-2.5 px-4 font-mono text-xs text-slate-500">{row.diff}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
