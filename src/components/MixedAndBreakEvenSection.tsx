"use client";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  ComposedChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from "recharts";
import { SlidersHorizontal, TrendingUp } from "lucide-react";
import { formatInr, formatInrCompact } from "@/lib/format";
import type { EstimateResponse } from "@/lib/types";

interface MixedAndBreakEvenSectionProps {
  estimate: EstimateResponse;
}

export function MixedAndBreakEvenSection({ estimate }: MixedAndBreakEvenSectionProps) {
  const { mixedPlan, breakEven } = estimate;

  const mixedCurveData = mixedPlan.curve.map((pt) => ({
    label: `${pt.reservedInstances}R`,
    reservedInstances: pt.reservedInstances,
    Reserved: Math.round(pt.reservedMonthlyCompute),
    "On-Demand": Math.round(pt.onDemandMonthlyCompute),
    "Total Compute": Math.round(pt.totalMonthlyCompute),
  }));

  const beMonth = breakEven.breakEvenMonths.cheapestCloud;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
      {/* Bonus Feature #2: Mixed Plan Optimizer */}
      <section className="cw-card p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-blue-700" />
              <h2 className="text-base font-bold text-slate-900">
                Mixed Plan Optimizer (Bonus)
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Automatic sweep of reserved base instances (0 → {mixedPlan.peakInstances}) plus on-demand burst capacity.
            </p>
          </div>
          <span className="shrink-0 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">
            R* = {mixedPlan.optimalReservedInstances} Reserved
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2.5 text-center">
          <div className="rounded-xl bg-blue-50 border border-blue-200 p-2.5">
            <div className="text-[10px] font-semibold uppercase text-blue-700">Optimal Split</div>
            <div className="text-sm font-bold font-mono text-blue-950 mt-0.5">
              {mixedPlan.optimalReservedInstances}R + {mixedPlan.maxOnDemandPeakInstances} OD
            </div>
          </div>
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5">
            <div className="text-[10px] font-semibold uppercase text-emerald-700">Vs On-Demand</div>
            <div className="text-sm font-bold font-mono text-emerald-950 mt-0.5">
              Save {formatInrCompact(mixedPlan.savingsVsOnDemand)}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
            <div className="text-[10px] font-semibold uppercase text-slate-600">Total / Month</div>
            <div className="text-sm font-bold font-mono text-slate-900 mt-0.5">
              {formatInr(mixedPlan.totalMonthlyCost)}
            </div>
          </div>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={mixedCurveData} margin={{ top: 10, right: 8, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#475569" }} />
              <YAxis
                tickFormatter={(v) => formatInrCompact(Number(v))}
                tick={{ fontSize: 10, fill: "#475569" }}
                width={58}
              />
              <Tooltip
                formatter={(value: number, name: string) => [formatInr(value), name]}
                contentStyle={{ borderRadius: "10px", fontSize: "12px" }}
              />
              <Legend wrapperStyle={{ fontSize: "11px" }} />
              <Bar dataKey="Reserved" stackId="c" fill="#1d4ed8" />
              <Bar dataKey="On-Demand" stackId="c" fill="#60a5fa" radius={[4, 4, 0, 0]} />
              <Line
                type="monotone"
                dataKey="Total Compute"
                stroke="#0f172a"
                strokeWidth={2}
                dot={{ r: 3 }}
              />
              <ReferenceLine
                x={`${mixedPlan.optimalReservedInstances}R`}
                stroke="#059669"
                strokeWidth={2}
                strokeDasharray="4 4"
                label={{
                  value: "Best",
                  position: "top",
                  fontSize: 10,
                  fill: "#059669",
                  fontWeight: 700,
                }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        <p className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
          <span className="font-semibold text-slate-800">Why this optimum works:</span> Reserved IaaS costs 60% of on-demand × 24h ={" "}
          <span className="font-mono font-semibold">{mixedPlan.breakevenHoursThreshold} hrs/day</span>. Reserving the{" "}
          <em>k</em>-th instance saves money whenever traffic requires at least <em>k</em> instances for 15+ hours/day.
        </p>
      </section>

      {/* Bonus Feature #1: Break-Even Chart */}
      <section className="cw-card p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-700" />
              <h2 className="text-base font-bold text-slate-900">
                On-Premise vs Cloud Break-Even (Bonus)
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Cumulative cash outlay over {breakEven.horizonMonths} months ({breakEven.onPremServers} server(s) × ₹2,40,000 CapEx + ₹3,000/mo power).
            </p>
          </div>
          <span
            className={`shrink-0 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
              beMonth ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"
            }`}
          >
            {beMonth ? `Month ${beMonth}` : `No crossover (${breakEven.horizonMonths}m)`}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs tabular-nums">
          {[
            { label: "vs On-Demand", value: breakEven.breakEvenMonths.onDemandIaas },
            { label: "vs Reserved", value: breakEven.breakEvenMonths.reservedIaas },
            { label: "vs PaaS", value: breakEven.breakEvenMonths.paas },
            { label: "vs Mixed Plan", value: breakEven.breakEvenMonths.mixedPlan },
          ].map((item) => (
            <div key={item.label} className="rounded-xl bg-slate-50 border border-slate-200 p-2">
              <div className="text-[10px] font-medium text-slate-500">{item.label}</div>
              <div className="font-mono font-bold text-slate-900 mt-0.5">
                {item.value ? `Month ${item.value}` : "Never"}
              </div>
            </div>
          ))}
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={breakEven.series} margin={{ top: 10, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="month"
                tickFormatter={(m) => `M${m}`}
                tick={{ fontSize: 10, fill: "#475569" }}
                interval={5}
              />
              <YAxis
                tickFormatter={(v) => formatInrCompact(Number(v))}
                tick={{ fontSize: 10, fill: "#475569" }}
                width={62}
              />
              <Tooltip
                labelFormatter={(m) => `Month ${m}`}
                formatter={(value: number, name: string) => [formatInr(value), name]}
                contentStyle={{ borderRadius: "10px", fontSize: "12px" }}
              />
              <Legend wrapperStyle={{ fontSize: "11px" }} />
              <Line
                type="monotone"
                dataKey="onPremise"
                name="On-Premise"
                stroke="#0f172a"
                strokeWidth={2.5}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="onDemandIaas"
                name="On-Demand IaaS"
                stroke="#1d4ed8"
                strokeWidth={1.8}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="paas"
                name="PaaS"
                stroke="#0d9488"
                strokeWidth={1.8}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="mixedPlan"
                name="Mixed IaaS"
                stroke="#d97706"
                strokeWidth={1.8}
                strokeDasharray="5 4"
                dot={false}
              />
              {beMonth !== null && (
                <ReferenceLine
                  x={beMonth}
                  stroke="#e11d48"
                  strokeDasharray="4 4"
                  label={{
                    value: `BE M${beMonth}`,
                    position: "insideTopRight",
                    fontSize: 10,
                    fill: "#e11d48",
                    fontWeight: 700,
                  }}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>

        <p className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
          <span className="font-semibold text-slate-800">Upfront CapEx:</span>{" "}
          <span className="font-mono">{formatInr(breakEven.onPremUpfrontCapex)}</span> at Month 0, plus{" "}
          <span className="font-mono">{formatInr(breakEven.onPremMonthlyOpex)}/mo</span> power, upkeep, storage, and transfer.
          {beMonth
            ? ` Cheapest cloud (${breakEven.cheapestCloudLabel}) stays cheaper until Month ${beMonth}.`
            : ` ${breakEven.cheapestCloudLabel} beats on-premise across the entire ${breakEven.horizonMonths}-month window.`}
        </p>
      </section>
    </div>
  );
}
