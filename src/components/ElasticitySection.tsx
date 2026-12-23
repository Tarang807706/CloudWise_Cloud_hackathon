"use client";

import { useState } from "react";
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from "recharts";
import { Activity, AlertOctagon, ChevronDown, ChevronUp, Flame, PiggyBank } from "lucide-react";
import { formatInr, formatPct } from "@/lib/format";
import type { EstimateResponse } from "@/lib/types";

interface ElasticitySectionProps {
  estimate: EstimateResponse;
}

export function ElasticitySection({ estimate }: ElasticitySectionProps) {
  const [showTable, setShowTable] = useState(false);
  const { elasticity } = estimate;

  const breachRows = elasticity.hourly.filter((r) => r.slaBreach);

  const instanceChartData = elasticity.hourly.map((row) => ({
    label: row.label,
    "Needed Instances": row.neededInstances,
    "Active (with delay)": row.activeInstances,
    "Fixed Peak": row.fixedPeakInstances,
    "Pre-Warm Ideal": row.preWarmInstances,
    slaBreach: row.slaBreach,
    breachMarker: row.slaBreach ? row.activeInstances : null,
  }));

  const cpuChartData = elasticity.hourly.map((row) => ({
    label: row.label,
    "Traffic (req/s)": row.rps,
    "Demand % of Active": row.rawDemandPct,
  }));

  return (
    <section className="cw-card p-5 sm:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-blue-700" />
            <h2 className="text-lg font-bold text-slate-900">
              24-Hour Elasticity &amp; Auto-Scaling Simulator
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {elasticity.vmLabel} ({elasticity.capacityRps} req/s raw · {elasticity.effectiveCapacityRps} req/s effective at {elasticity.targetUtilisationPct}% target · min {elasticity.minInstances} · {elasticity.scaleUpDelayHours}h scale-up delay).
          </p>
        </div>
        <span className="self-start text-[11px] font-mono font-medium px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
          {elasticity.totalScaleOutEvents} scale-out · {elasticity.totalScaleInEvents} scale-in
        </span>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Over-Provisioning Waste
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {formatPct(elasticity.overProvisioningWastePct)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {elasticity.wastedInstanceHoursPerDay} wasted inst-hrs/day vs fixed peak
          </div>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
          <div className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
            <PiggyBank className="w-3.5 h-3.5" />
            Money Saved by Scaling
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-900 mt-1">
            {formatInr(elasticity.moneySavedByScalingMonthly)}
          </div>
          <div className="text-[11px] text-emerald-700 mt-0.5">
            {formatPct(elasticity.savingsPct)} less than fixed {elasticity.peakInstances} VM(s)/mo
          </div>
        </div>

        <div
          className={`rounded-xl border p-3.5 ${
            elasticity.slaBreachHours > 0
              ? "border-rose-200 bg-rose-50/70"
              : "border-emerald-200 bg-emerald-50/40"
          }`}
        >
          <div
            className={`flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide ${
              elasticity.slaBreachHours > 0 ? "text-rose-800" : "text-emerald-800"
            }`}
          >
            <AlertOctagon className="w-3.5 h-3.5" />
            SLA Breach Hours
          </div>
          <div
            className={`text-2xl font-bold font-mono tabular-nums mt-1 ${
              elasticity.slaBreachHours > 0 ? "text-rose-900" : "text-emerald-900"
            }`}
          >
            {elasticity.slaBreachHours} hr(s)
          </div>
          <div
            className={`text-[11px] mt-0.5 ${
              elasticity.slaBreachHours > 0 ? "text-rose-700" : "text-emerald-700"
            }`}
          >
            {elasticity.hardOverloadHours > 0
              ? `${elasticity.hardOverloadHours} hard overload (>100% cap)`
              : "Due to 1h scale-up boot delay"}
          </div>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5">
          <div className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-amber-800">
            <Flame className="w-3.5 h-3.5" />
            Pre-Warm Cost (Zero Breach)
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-amber-900 mt-1">
            +{formatInr(elasticity.predictivePreWarmExtraMonthly)}
          </div>
          <div className="text-[11px] text-amber-800 mt-0.5">
            /mo extra to scale 1h ahead of peaks
          </div>
        </div>
      </div>

      {/* Charts side-by-side */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
            Instances: Needed vs Active (1h delay) vs Fixed Peak
          </h3>
          <div className="h-72 w-full rounded-xl border border-slate-200 bg-white p-2">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={instanceChartData} margin={{ top: 10, right: 12, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#475569" }} interval={2} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#475569" }} />
                <Tooltip contentStyle={{ borderRadius: "10px", fontSize: "12px" }} />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <Area
                  type="stepAfter"
                  dataKey="Needed Instances"
                  stroke="#1d4ed8"
                  fill="#dbeafe"
                  strokeWidth={2}
                />
                <Line
                  type="stepAfter"
                  dataKey="Active (with delay)"
                  stroke="#059669"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="Fixed Peak"
                  stroke="#64748b"
                  strokeDasharray="5 5"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="breachMarker"
                  name="SLA Breach"
                  stroke="transparent"
                  dot={{ r: 5, fill: "#e11d48", stroke: "#fff", strokeWidth: 1.5 }}
                  activeDot={{ r: 6 }}
                  connectNulls={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
            Traffic Curve (req/s) &amp; Active CPU Demand %
          </h3>
          <div className="h-72 w-full rounded-xl border border-slate-200 bg-white p-2">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={cpuChartData} margin={{ top: 10, right: 20, left: -8, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#475569" }} interval={2} />
                <YAxis yAxisId="left" tick={{ fontSize: 10, fill: "#1d4ed8" }} />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fontSize: 10, fill: "#d97706" }}
                />
                <Tooltip contentStyle={{ borderRadius: "10px", fontSize: "12px" }} />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <ReferenceLine
                  yAxisId="right"
                  y={elasticity.targetUtilisationPct}
                  stroke="#059669"
                  strokeDasharray="4 4"
                  label={{
                    value: `${elasticity.targetUtilisationPct}% target`,
                    position: "insideBottomLeft",
                    offset: 4,
                    fontSize: 10,
                    fill: "#047857",
                  }}
                />
                <ReferenceLine
                  yAxisId="right"
                  y={100}
                  stroke="#e11d48"
                  strokeDasharray="3 3"
                  label={{
                    value: "100% cap",
                    position: "insideTopLeft",
                    offset: 4,
                    fontSize: 10,
                    fill: "#be123c",
                  }}
                />
                <Area
                  yAxisId="left"
                  type="monotone"
                  dataKey="Traffic (req/s)"
                  stroke="#1d4ed8"
                  fill="#eff6ff"
                  strokeWidth={2}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="Demand % of Active"
                  stroke="#d97706"
                  strokeWidth={2}
                  dot={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* SLA Breach Hours Callout */}
      {breachRows.length > 0 ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-rose-800">
            <AlertOctagon className="w-4 h-4" />
            SLA Breach Hours Caused by {elasticity.scaleUpDelayHours}-Hour Scale-Up Delay
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {breachRows.map((row) => (
              <div
                key={row.hour}
                className="bg-white border border-rose-200 rounded-lg px-3 py-2 text-xs flex items-center justify-between gap-2"
              >
                <div>
                  <span className="font-mono font-bold text-slate-900">{row.label}</span>
                  <span className="text-slate-500 ml-1.5">
                    {row.activeInstances}/{row.neededInstances} inst
                  </span>
                  <div className="text-[11px] text-slate-500">
                    {row.rps} req/s · demand {row.rawDemandPct.toFixed(0)}%
                    {row.droppedRps > 0 ? ` · ${row.droppedRps} dropped/s` : ""}
                  </div>
                </div>
                <span
                  className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full shrink-0 ${
                    row.breachSeverity === "overload"
                      ? "bg-rose-600 text-white"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {row.breachSeverity === "overload" ? "Overload" : ">70% SLA"}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3 text-xs text-emerald-800">
          Zero SLA breach hours on this traffic curve — active instances kept pace with demand across all 24 hours.
        </div>
      )}

      {/* Expandable Full 24-Hour Log */}
      <div>
        <button
          type="button"
          onClick={() => setShowTable((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-900 cursor-pointer"
        >
          {showTable ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          {showTable ? "Hide" : "Show"} full 24-hour simulation table
        </button>

        {showTable && (
          <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-xs text-left tabular-nums">
              <thead className="bg-slate-50 uppercase tracking-wide text-[10px] text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-2 px-2.5">Hour</th>
                  <th className="py-2 px-2.5 text-right">req/s</th>
                  <th className="py-2 px-2.5 text-right">Needed</th>
                  <th className="py-2 px-2.5 text-right">Active</th>
                  <th className="py-2 px-2.5 text-right">Fixed Peak</th>
                  <th className="py-2 px-2.5 text-right">CPU Demand %</th>
                  <th className="py-2 px-2.5">Scale Event</th>
                  <th className="py-2 px-2.5">SLA</th>
                  <th className="py-2 px-2.5 text-right">Elastic ₹/hr</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {elasticity.hourly.map((row) => (
                  <tr
                    key={row.hour}
                    className={row.slaBreach ? "bg-rose-50/70" : "hover:bg-slate-50"}
                  >
                    <td className="py-1.5 px-2.5 font-semibold text-slate-900">{row.label}</td>
                    <td className="py-1.5 px-2.5 text-right">{row.rps}</td>
                    <td className="py-1.5 px-2.5 text-right font-semibold text-blue-800">
                      {row.neededInstances}
                    </td>
                    <td className="py-1.5 px-2.5 text-right text-emerald-800">
                      {row.activeInstances}
                    </td>
                    <td className="py-1.5 px-2.5 text-right text-slate-500">
                      {row.fixedPeakInstances}
                    </td>
                    <td className="py-1.5 px-2.5 text-right">{row.rawDemandPct.toFixed(1)}%</td>
                    <td className="py-1.5 px-2.5 font-sans">
                      {row.scaleEvent === "steady" ? (
                        <span className="text-slate-400">steady</span>
                      ) : row.scaleEvent === "scale-out" ? (
                        <span className="text-amber-700 font-semibold">
                          scale-out +{row.scaleDelta}
                        </span>
                      ) : (
                        <span className="text-sky-700 font-semibold">
                          scale-in {row.scaleDelta}
                        </span>
                      )}
                    </td>
                    <td className="py-1.5 px-2.5 font-sans">
                      {row.breachSeverity === "none" ? (
                        <span className="text-emerald-700">OK</span>
                      ) : row.breachSeverity === "overload" ? (
                        <span className="text-rose-700 font-bold">OVERLOAD</span>
                      ) : (
                        <span className="text-amber-700 font-bold">&gt;70%</span>
                      )}
                    </td>
                    <td className="py-1.5 px-2.5 text-right">{formatInr(row.hourlyCost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
