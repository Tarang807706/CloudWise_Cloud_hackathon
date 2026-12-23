"use client";

import { useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { IndianRupee, Cpu, Info } from "lucide-react";
import { formatInr, formatInrCompact } from "@/lib/format";
import type { EstimateResponse } from "@/lib/types";

interface CostComparisonSectionProps {
  estimate: EstimateResponse;
}

export function CostComparisonSection({ estimate }: CostComparisonSectionProps) {
  const [saasBundlesStorageAndEgress, setSaasBundlesStorageAndEgress] = useState(false);

  const { costComparison, mixedPlan, vmSizeBreakdown, workloadSummary } = estimate;

  const adjustedSaas = saasBundlesStorageAndEgress
    ? {
        ...costComparison.saas,
        storageCost: 0,
        transferCost: 0,
        totalMonthlyCost: costComparison.saas.computeCost,
        notes: "UI comparison mode: assumes SaaS vendor bundles storage & egress",
      }
    : costComparison.saas;

  const allOptions = [
    costComparison.onDemandIaas,
    costComparison.reservedIaas,
    costComparison.paas,
    adjustedSaas,
    costComparison.onPremise,
  ];

  const mixedRow = {
    id: "mixedPlan" as const,
    label: `Mixed IaaS (${mixedPlan.optimalReservedInstances}R + OD)`,
    serviceModel: "IaaS (Bonus)",
    subtitle: "Reserved base + on-demand peak",
    computeCost: mixedPlan.reservedMonthlyCompute + mixedPlan.onDemandMonthlyCompute,
    storageCost: mixedPlan.storageCost,
    transferCost: mixedPlan.transferCost,
    totalMonthlyCost: mixedPlan.totalMonthlyCost,
    unitPriceLabel: `Auto-optimized R* = ${mixedPlan.optimalReservedInstances}`,
    effectiveCapacityPerInstance: costComparison.onDemandIaas.effectiveCapacityPerInstance,
    peakUnits: mixedPlan.peakInstances,
    avgUnits: null,
    notes: `Saves ${formatInr(mixedPlan.savingsVsOnDemand)}/mo vs pure on-demand`,
  };

  const chartData = [...allOptions, mixedRow].map((opt) => ({
    name:
      opt.id === "onDemandIaas"
        ? "On-Demand\nIaaS"
        : opt.id === "reservedIaas"
        ? "Reserved\nIaaS"
        : opt.id === "paas"
        ? "PaaS"
        : opt.id === "saas"
        ? "SaaS"
        : opt.id === "onPremise"
        ? "On-Premise"
        : "Mixed Plan\n(Bonus)",
    Compute: Math.round(opt.computeCost),
    Storage: Math.round(opt.storageCost),
    "Data Transfer": Math.round(opt.transferCost),
    total: Math.round(opt.totalMonthlyCost),
  }));

  const minTotal = Math.min(...[...allOptions, mixedRow].map((o) => o.totalMonthlyCost));

  return (
    <section className="cw-card p-5 sm:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <IndianRupee className="w-4 h-4 text-blue-700" />
            <h2 className="text-lg font-bold text-slate-900">
              Monthly Cost Comparison (30-Day Month)
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Compute, storage (₹2/GB-month), and data transfer out (₹5/GB) shown separately using the official ABES Cloud rate card.
          </p>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={saasBundlesStorageAndEgress}
            onChange={(e) => setSaasBundlesStorageAndEgress(e.target.checked)}
            className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          Assume SaaS bundles storage &amp; egress
        </label>
      </div>

      {/* Stacked Bar Chart */}
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 10, right: 16, left: 4, bottom: 16 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis
              dataKey="name"
              tick={{ fontSize: 11, fill: "#334155" }}
              interval={0}
              height={40}
            />
            <YAxis
              tickFormatter={(v) => formatInrCompact(Number(v))}
              tick={{ fontSize: 11, fill: "#475569" }}
              width={66}
            />
            <Tooltip
              formatter={(value: number, name: string) => [formatInr(value), name]}
              contentStyle={{
                borderRadius: "10px",
                border: "1px solid #cbd5e1",
                fontSize: "12px",
              }}
            />
            <Legend wrapperStyle={{ fontSize: "12px" }} />
            <Bar dataKey="Compute" stackId="a" fill="#1d4ed8" radius={[0, 0, 0, 0]} />
            <Bar dataKey="Storage" stackId="a" fill="#0d9488" />
            <Bar dataKey="Data Transfer" stackId="a" fill="#f59e0b" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Itemized Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500 border-b border-slate-200">
            <tr>
              <th className="py-2.5 px-3">Option</th>
              <th className="py-2.5 px-3">Rate / Sizing</th>
              <th className="py-2.5 px-3 text-right">Compute</th>
              <th className="py-2.5 px-3 text-right">Storage</th>
              <th className="py-2.5 px-3 text-right">Transfer Out</th>
              <th className="py-2.5 px-3 text-right">Total / Month</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 tabular-nums">
            {[...allOptions, mixedRow].map((opt) => {
              const isCheapest = Math.abs(opt.totalMonthlyCost - minTotal) < 0.5;
              const isMixed = opt.id === "mixedPlan";
              return (
                <tr
                  key={opt.id}
                  className={
                    isCheapest
                      ? "bg-emerald-50/60 font-medium"
                      : isMixed
                      ? "bg-blue-50/40"
                      : "hover:bg-slate-50/60"
                  }
                >
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900">{opt.label}</span>
                      {isCheapest && (
                        <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-600 text-white">
                          Cheapest
                        </span>
                      )}
                      {isMixed && !isCheapest && (
                        <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-blue-100 text-blue-800">
                          Bonus
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">{opt.notes}</div>
                  </td>
                  <td className="py-3 px-3 text-xs text-slate-600">
                    <div>{opt.unitPriceLabel}</div>
                    {opt.effectiveCapacityPerInstance !== null && (
                      <div className="text-[11px] text-slate-400">
                        Eff. {opt.effectiveCapacityPerInstance} req/s/unit
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-xs sm:text-sm text-slate-800">
                    {formatInr(opt.computeCost)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-xs sm:text-sm text-slate-800">
                    {formatInr(opt.storageCost)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-xs sm:text-sm text-slate-800">
                    {formatInr(opt.transferCost)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-sm font-bold text-slate-900">
                    {formatInr(opt.totalMonthlyCost)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Innovation: IaaS VM Size Granularity Matrix */}
      <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
            <Cpu className="w-4 h-4 text-blue-700" />
            IaaS VM Size Sensitivity Matrix (Small vs Medium vs Large)
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
            <Info className="w-3.5 h-3.5" />
            All 3 cost ₹0.04 per req/s-hr; difference comes from ceiling rounding waste
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {vmSizeBreakdown.map((vm) => {
            const isActive = vm.size === workloadSummary.chosenIaasVmSize;
            return (
              <div
                key={vm.size}
                className={`rounded-xl border p-3.5 bg-white ${
                  isActive ? "border-blue-400 ring-1 ring-blue-200" : "border-slate-200"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="font-semibold text-sm text-slate-900">{vm.label}</div>
                  {isActive && (
                    <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-blue-100 text-blue-800">
                      Active
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {vm.specs} · ₹{vm.pricePerHour}/hr · Eff. {vm.effectiveCapacityRps} req/s
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs tabular-nums">
                  <div>
                    <div className="text-slate-400 text-[10px] uppercase">On-Demand</div>
                    <div className="font-mono font-bold text-slate-900">
                      {formatInr(vm.onDemandTotalMonthly)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400 text-[10px] uppercase">Mixed Plan</div>
                    <div className="font-mono font-semibold text-blue-800">
                      {formatInr(
                        vm.mixedTotalComputeMonthly +
                          costComparison.onDemandIaas.storageCost +
                          costComparison.onDemandIaas.transferCost,
                      )}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400 text-[10px] uppercase">Peak Units</div>
                    <div className="font-mono text-slate-700">{vm.peakInstances} VM(s)</div>
                  </div>
                  <div>
                    <div className="text-slate-400 text-[10px] uppercase">Waste vs Fixed</div>
                    <div className="font-mono text-slate-700">{vm.overProvisioningWastePct}%</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
