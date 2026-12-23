import Link from "next/link";
import { BookOpen, ArrowRight, Sliders, IndianRupee, Layers, Globe } from "lucide-react";
import {
  ABES_RATE_CARD,
  DECISION_RULES,
  DECISION_THRESHOLDS,
  SYSTEM_PARAMS,
} from "@/config/cloudwise";

export default function HowWeDecidePage() {
  const serviceRules = DECISION_RULES.filter((r) => r.category === "service");
  const deploymentRules = DECISION_RULES.filter((r) => r.category === "deployment");

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-blue-700 text-xs font-semibold uppercase tracking-wider">
          <BookOpen className="w-4 h-4" />
          Transparent Decision Engine
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
          How We Decide
        </h1>
        <p className="text-sm text-slate-600 max-w-3xl">
          Every recommendation in CloudWise is deterministic and auditable — zero black boxes. All system parameters, pricing rates, and rule definitions live in a single config file:{" "}
          <code className="font-mono text-xs bg-slate-200/80 px-1.5 py-0.5 rounded">
            src/config/cloudwise.ts
          </code>
          .
        </p>
      </div>

      {/* System Parameters */}
      <section className="cw-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Sliders className="w-4 h-4 text-blue-700" />
          <h2 className="text-lg font-bold text-slate-900">Official System Parameters (Page 1)</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
            <div className="text-xs font-semibold text-slate-500 uppercase">Target Utilisation</div>
            <div className="text-2xl font-bold font-mono text-slate-900 mt-1">
              {Math.round(SYSTEM_PARAMS.targetUtilisation * 100)}%
            </div>
            <div className="text-xs text-slate-500 mt-1">Per instance headroom target</div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
            <div className="text-xs font-semibold text-slate-500 uppercase">Minimum Instances</div>
            <div className="text-2xl font-bold font-mono text-slate-900 mt-1">
              {SYSTEM_PARAMS.minInstances}
            </div>
            <div className="text-xs text-slate-500 mt-1">Active floor at every hour</div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
            <div className="text-xs font-semibold text-slate-500 uppercase">Scale-Up Delay</div>
            <div className="text-2xl font-bold font-mono text-slate-900 mt-1">
              {SYSTEM_PARAMS.scaleUpDelayHours} hour
            </div>
            <div className="text-xs text-slate-500 mt-1">New instance serves traffic next hour</div>
          </div>
        </div>

        <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-3 text-sm text-blue-950 font-mono">
          instances_needed(h) = max(minInstances, ceil(rps(h) ÷ (instanceCapacity × targetUtilisation)))
        </div>
      </section>

      {/* ABES Rate Card */}
      <section className="cw-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <IndianRupee className="w-4 h-4 text-blue-700" />
          <h2 className="text-lg font-bold text-slate-900">ABES Cloud Rate Card (Fictional)</h2>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-sm text-left tabular-nums">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2.5 px-4">Option</th>
                <th className="py-2.5 px-4">Price</th>
                <th className="py-2.5 px-4">Raw Capacity</th>
                <th className="py-2.5 px-4">Effective (70%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(["small", "medium", "large"] as const).map((key) => {
                const vm = ABES_RATE_CARD.iaas[key];
                return (
                  <tr key={key}>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">
                      {vm.label} ({vm.specs})
                    </td>
                    <td className="py-2.5 px-4 font-mono">₹{vm.pricePerHour}/hr</td>
                    <td className="py-2.5 px-4 font-mono">{vm.capacityRps} req/s</td>
                    <td className="py-2.5 px-4 font-mono text-blue-800">
                      {Math.round(vm.capacityRps * SYSTEM_PARAMS.targetUtilisation)} req/s
                    </td>
                  </tr>
                );
              })}
              <tr>
                <td className="py-2.5 px-4 font-semibold text-slate-900">Reserved IaaS (any size)</td>
                <td className="py-2.5 px-4 font-mono">40% off × 720 hrs/mo</td>
                <td className="py-2.5 px-4 text-slate-600">Same as on-demand</td>
                <td className="py-2.5 px-4 text-slate-600">70% of VM cap</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-semibold text-slate-900">PaaS app instance</td>
                <td className="py-2.5 px-4 font-mono">₹{ABES_RATE_CARD.paas.pricePerHour}/hr</td>
                <td className="py-2.5 px-4 font-mono">{ABES_RATE_CARD.paas.capacityRps} req/s</td>
                <td className="py-2.5 px-4 font-mono text-blue-800">
                  {Math.round(ABES_RATE_CARD.paas.capacityRps * SYSTEM_PARAMS.targetUtilisation)} req/s
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-semibold text-slate-900">SaaS subscription</td>
                <td className="py-2.5 px-4 font-mono">₹{ABES_RATE_CARD.saas.pricePerUserPerMonth}/user/month</td>
                <td className="py-2.5 px-4 text-slate-600">Unlimited</td>
                <td className="py-2.5 px-4 text-slate-600">Unlimited</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-semibold text-slate-900">On-premise server (= VM Large)</td>
                <td className="py-2.5 px-4 font-mono">₹2,40,000 / 36 mo + ₹3,000/mo</td>
                <td className="py-2.5 px-4 font-mono">{ABES_RATE_CARD.onPremise.capacityRps} req/s</td>
                <td className="py-2.5 px-4 font-mono text-blue-800">
                  {Math.round(ABES_RATE_CARD.onPremise.capacityRps * SYSTEM_PARAMS.targetUtilisation)} req/s
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-semibold text-slate-900">Storage</td>
                <td className="py-2.5 px-4 font-mono">₹{ABES_RATE_CARD.storagePricePerGbMonth}/GB-month</td>
                <td className="py-2.5 px-4 text-slate-400">–</td>
                <td className="py-2.5 px-4 text-slate-400">–</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-semibold text-slate-900">Data transfer out</td>
                <td className="py-2.5 px-4 font-mono">₹{ABES_RATE_CARD.dataTransferOutPricePerGb}/GB</td>
                <td className="py-2.5 px-4 text-slate-400">–</td>
                <td className="py-2.5 px-4 text-slate-400">–</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Service Model Rules */}
      <section id="service-rules" className="cw-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-blue-700" />
          <h2 className="text-lg font-bold text-slate-900">
            Service Model Rules (Evaluated Top-to-Bottom, First Match Wins)
          </h2>
        </div>

        <div className="space-y-3">
          {serviceRules.map((rule) => (
            <div
              key={rule.id}
              className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-900 text-white">
                    {rule.id}
                  </span>
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800">
                    → {rule.outcome}
                  </span>
                  <span className="text-[11px] text-slate-500">{rule.syllabusConcept}</span>
                </div>
                <div className="text-sm font-semibold text-slate-900">
                  IF {rule.conditionSummary}
                </div>
                <p className="text-xs text-slate-600 leading-relaxed max-w-3xl">
                  {rule.rationale}
                </p>
              </div>
              <Link
                href={`/?template=${rule.sampleTemplateId}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-200 bg-white hover:bg-blue-50 text-xs font-semibold text-blue-700 shrink-0 self-start lg:self-center"
              >
                Try this rule
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Deployment Model Rules */}
      <section id="deployment-rules" className="cw-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-emerald-700" />
            <h2 className="text-lg font-bold text-slate-900">
              Deployment Model Rules (First Match Wins)
            </h2>
          </div>
          <span className="text-xs font-mono text-slate-500">
            Burst threshold: {DECISION_THRESHOLDS.burstRatioForHybrid}× · Steady ownership: &lt;{DECISION_THRESHOLDS.steadyRatioForOwnership}× &amp; ≤{DECISION_THRESHOLDS.ownershipBreakEvenMonths}mo BE
          </span>
        </div>

        <div className="space-y-3">
          {deploymentRules.map((rule) => (
            <div
              key={rule.id}
              className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-900 text-white">
                    {rule.id}
                  </span>
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                    → {rule.outcome}
                  </span>
                  <span className="text-[11px] text-slate-500">{rule.syllabusConcept}</span>
                </div>
                <div className="text-sm font-semibold text-slate-900">
                  IF {rule.conditionSummary}
                </div>
                <p className="text-xs text-slate-600 leading-relaxed max-w-3xl">
                  {rule.rationale}
                </p>
              </div>
              <Link
                href={`/?template=${rule.sampleTemplateId}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-200 bg-white hover:bg-emerald-50 text-xs font-semibold text-emerald-700 shrink-0 self-start lg:self-center"
              >
                Try this rule
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
