import {
  ABES_RATE_CARD,
  DECISION_THRESHOLDS,
  HACKATHON_META,
  SYSTEM_PARAMS,
  type VmSizeKey,
} from "@/config/cloudwise";
import type {
  BreakEvenPoint,
  BreakEvenResult,
  DeploymentModel,
  ElasticitySummary,
  EstimateResponse,
  HourlySimulationRow,
  MixedPlanPoint,
  MixedPlanResult,
  RecommendationResult,
  ServiceModel,
  VmSizeEvaluation,
  WorkloadInput,
} from "@/lib/types";

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatHourLabel(hour: number): string {
  return `${hour.toString().padStart(2, "0")}:00`;
}

/**
 * Official Page 1 formula:
 * Instances needed in an hour = ceiling(rps / (capacity × targetUtilisation)),
 * never below minInstances.
 */
export function computeInstancesNeeded(
  rps: number,
  capacityRps: number,
  targetUtilisation: number = SYSTEM_PARAMS.targetUtilisation,
  minInstances: number = SYSTEM_PARAMS.minInstances,
): number {
  const effectiveCap = capacityRps * targetUtilisation;
  if (effectiveCap <= 0) {
    throw new Error("Effective capacity per instance must be positive.");
  }
  const safeRps = Math.max(0, rps);
  const raw = safeRps / effectiveCap;
  // Tiny epsilon guard prevents floating-point glitches like 140 / (200 * 0.7) = 1.0000000000000002 -> ceil 2.
  const rounded = Math.ceil(raw - 1e-9);
  return Math.max(minInstances, rounded);
}

/**
 * Runs the 24-hour elasticity simulation for a single instance class
 * (IaaS VM Small / Medium / Large, or PaaS App Instance).
 */
export function simulateElasticity(
  trafficCurve: number[],
  capacityRps: number,
  pricePerHour: number,
  vmSize: VmSizeKey,
  vmLabel: string,
): ElasticitySummary {
  const { targetUtilisation, minInstances, scaleUpDelayHours, daysPerMonth, hoursPerDay } =
    SYSTEM_PARAMS;
  const effectiveCapacityRps = round2(capacityRps * targetUtilisation);
  const needed = trafficCurve.map((rps) =>
    computeInstancesNeeded(rps, capacityRps, targetUtilisation, minInstances),
  );
  const peakRps = Math.max(...trafficCurve);
  const peakInstances = Math.max(...needed);
  const minNeededInstances = Math.min(...needed);

  // Track pending scale-out launches indexed by the hour they become ready to serve traffic.
  const delay = Math.max(0, Math.floor(scaleUpDelayHours));
  const pendingReady = new Map<number, number>();
  let running = needed[0]; // Hour 0 starts warm at steady midnight requirement.
  let warmUpBilledExtraHours = 0;

  const hourly: HourlySimulationRow[] = [];
  let slaBreachHours = 0;
  let hardOverloadHours = 0;
  let maxRawDemandPct = 0;
  let totalScaleOutEvents = 0;
  let totalScaleInEvents = 0;
  const breachHourIndices: number[] = [];

  for (let h = 0; h < hoursPerDay; h++) {
    const rps = trafficCurve[h];
    const desired = needed[h];

    // Activate any instances scheduled to finish booting at hour h.
    const arriving = pendingReady.get(h) ?? 0;
    if (arriving > 0) {
      running += arriving;
      pendingReady.delete(h);
    }

    const totalPending = Array.from(pendingReady.values()).reduce((sum, n) => sum + n, 0);
    let active = running;
    let bootingThisHour = totalPending;
    let scaleEvent: HourlySimulationRow["scaleEvent"] = "steady";
    let scaleDelta = 0;

    if (desired > running + totalPending) {
      // Trigger a scale-out for the shortfall; ready at h + delay.
      const toLaunch = desired - (running + totalPending);
      scaleEvent = "scale-out";
      scaleDelta = toLaunch;
      totalScaleOutEvents += 1;

      if (delay === 0) {
        running += toLaunch;
        active = running;
        bootingThisHour = 0;
      } else {
        const readyAt = h + delay;
        pendingReady.set(readyAt, (pendingReady.get(readyAt) ?? 0) + toLaunch);
        bootingThisHour = totalPending + toLaunch;
      }
    } else if (desired < running) {
      // Immediate scale-in when demand drops below active capacity; cancel superfluous pending launches.
      scaleDelta = desired - running; // negative
      scaleEvent = "scale-in";
      totalScaleInEvents += 1;
      running = desired;
      active = running;
      pendingReady.clear();
      bootingThisHour = 0;
    } else if (desired < running + totalPending) {
      // Trim excess pending launches that are no longer needed.
      let keepPending = desired - running;
      for (const [readyAt, count] of Array.from(pendingReady.entries()).sort((a, b) => a[0] - b[0])) {
        if (keepPending <= 0) {
          pendingReady.delete(readyAt);
        } else if (count > keepPending) {
          pendingReady.set(readyAt, keepPending);
          keepPending = 0;
        } else {
          keepPending -= count;
        }
      }
      bootingThisHour = Math.max(0, desired - running);
    }

    // Optional realism metric: extra instance-hours if booting instances overlap with excess above desired.
    if (bootingThisHour > 0) {
      warmUpBilledExtraHours += Math.max(0, active + bootingThisHour - desired);
    }

    const totalRawCap = active * capacityRps;
    const rawDemandPct = totalRawCap > 0 ? round2((rps / totalRawCap) * 100) : 0;
    const cpuUtilisationPct = round2(Math.min(100, rawDemandPct));
    const droppedRps = round2(Math.max(0, rps - totalRawCap));
    if (rawDemandPct > maxRawDemandPct) maxRawDemandPct = rawDemandPct;

    const slaBreach = active < desired;
    let breachSeverity: HourlySimulationRow["breachSeverity"] = "none";
    if (slaBreach) {
      slaBreachHours += 1;
      breachHourIndices.push(h);
      if (rps > totalRawCap + 1e-9) {
        breachSeverity = "overload";
        hardOverloadHours += 1;
      } else {
        breachSeverity = "target";
      }
    }

    // Predictive pre-warm curve: max of needed over [h, h + delay] avoids all breaches.
    let preWarmInstances = desired;
    for (let look = 1; look <= delay; look++) {
      const idx = Math.min(hoursPerDay - 1, h + look);
      if (needed[idx] > preWarmInstances) {
        preWarmInstances = needed[idx];
      }
    }

    hourly.push({
      hour: h,
      label: formatHourLabel(h),
      rps: round2(rps),
      neededInstances: desired,
      activeInstances: active,
      fixedPeakInstances: peakInstances,
      bootingInstances: bootingThisHour,
      cpuUtilisationPct,
      rawDemandPct,
      droppedRps,
      scaleEvent,
      scaleDelta,
      slaBreach,
      breachSeverity,
      hourlyCost: round2(desired * pricePerHour),
      fixedHourlyCost: round2(peakInstances * pricePerHour),
      preWarmInstances,
    });
  }

  const fixedInstanceHoursPerDay = peakInstances * hoursPerDay;
  const elasticInstanceHoursPerDay = needed.reduce((sum, n) => sum + n, 0);
  const wastedInstanceHoursPerDay = fixedInstanceHoursPerDay - elasticInstanceHoursPerDay;
  const overProvisioningWastePct =
    fixedInstanceHoursPerDay > 0
      ? round2((wastedInstanceHoursPerDay / fixedInstanceHoursPerDay) * 100)
      : 0;

  const fixedMonthlyComputeCost = round2(fixedInstanceHoursPerDay * daysPerMonth * pricePerHour);
  const elasticMonthlyComputeCost = round2(elasticInstanceHoursPerDay * daysPerMonth * pricePerHour);
  const moneySavedByScalingMonthly = round2(fixedMonthlyComputeCost - elasticMonthlyComputeCost);
  const savingsPct =
    fixedMonthlyComputeCost > 0
      ? round2((moneySavedByScalingMonthly / fixedMonthlyComputeCost) * 100)
      : 0;

  const preWarmHoursPerDay = hourly.reduce((sum, row) => sum + row.preWarmInstances, 0);
  const predictivePreWarmExtraMonthly = round2(
    Math.max(0, preWarmHoursPerDay - elasticInstanceHoursPerDay) * daysPerMonth * pricePerHour,
  );

  // Warm-up billing delta: if provider charges booting instances during the delay hour
  // when needed already rose (already included in elastic `desired`), difference vs active-only:
  const warmUpBillingDeltaMonthly = round2(warmUpBilledExtraHours * daysPerMonth * pricePerHour);

  return {
    vmSize,
    vmLabel,
    pricePerHour,
    capacityRps,
    effectiveCapacityRps,
    targetUtilisationPct: round2(targetUtilisation * 100),
    minInstances,
    scaleUpDelayHours: delay,
    peakRps: round2(peakRps),
    peakInstances,
    minNeededInstances,
    fixedInstanceHoursPerDay,
    elasticInstanceHoursPerDay,
    wastedInstanceHoursPerDay,
    overProvisioningWastePct,
    fixedMonthlyComputeCost,
    elasticMonthlyComputeCost,
    moneySavedByScalingMonthly,
    savingsPct,
    warmUpBillingDeltaMonthly,
    predictivePreWarmExtraMonthly,
    slaBreachHours,
    hardOverloadHours,
    breachHourIndices,
    maxRawDemandPct: round2(maxRawDemandPct),
    totalScaleOutEvents,
    totalScaleInEvents,
    hourly,
  };
}

/**
 * Bonus Feature #2: Mixed Plan Optimizer
 * Sweeps R = 0..peakInstances reserved instances for base load + on-demand for peaks
 * and finds the mathematically cheapest combination.
 */
export function optimizeMixedPlan(
  trafficCurve: number[],
  vmSize: VmSizeKey,
  storageCost: number,
  transferCost: number,
): MixedPlanResult {
  const vm = ABES_RATE_CARD.iaas[vmSize];
  const { daysPerMonth, hoursPerMonth, hoursPerDay } = SYSTEM_PARAMS;
  const needed = trafficCurve.map((rps) =>
    computeInstancesNeeded(rps, vm.capacityRps),
  );
  const peakInstances = Math.max(...needed);
  const totalNeededHours = needed.reduce((sum, n) => sum + n, 0);
  const reservedRatePerHour = vm.pricePerHour * ABES_RATE_CARD.reservedIaaS.billedMultiplier;

  const curve: MixedPlanPoint[] = [];
  let optimal: MixedPlanPoint | null = null;

  for (let r = 0; r <= peakInstances; r++) {
    const reservedMonthlyCompute = round2(r * reservedRatePerHour * hoursPerMonth);
    const onDemandHoursPerDay = needed.reduce((sum, n) => sum + Math.max(0, n - r), 0);
    const onDemandMonthlyCompute = round2(onDemandHoursPerDay * daysPerMonth * vm.pricePerHour);
    const totalMonthlyCompute = round2(reservedMonthlyCompute + onDemandMonthlyCompute);
    const totalMonthlyCost = round2(totalMonthlyCompute + storageCost + transferCost);
    const coveredHours = needed.reduce((sum, n) => sum + Math.min(n, r), 0);
    const reservedHoursCoveredPct =
      totalNeededHours > 0 ? round2((coveredHours / totalNeededHours) * 100) : 0;

    const point: MixedPlanPoint = {
      reservedInstances: r,
      reservedMonthlyCompute,
      onDemandMonthlyCompute,
      totalMonthlyCompute,
      totalMonthlyCost,
      reservedHoursCoveredPct,
      isOptimal: false,
    };
    curve.push(point);

    if (!optimal || point.totalMonthlyCost < optimal.totalMonthlyCost - 1e-6) {
      optimal = point;
    }
  }

  const chosen = optimal!;
  chosen.isOptimal = true;

  const fullOnDemand = curve[0];
  const fullReserved = curve[curve.length - 1];

  return {
    vmSize,
    vmLabel: vm.label,
    peakInstances,
    optimalReservedInstances: chosen.reservedInstances,
    maxOnDemandPeakInstances: peakInstances - chosen.reservedInstances,
    reservedMonthlyCompute: chosen.reservedMonthlyCompute,
    onDemandMonthlyCompute: chosen.onDemandMonthlyCompute,
    storageCost: round2(storageCost),
    transferCost: round2(transferCost),
    totalMonthlyCost: chosen.totalMonthlyCost,
    savingsVsOnDemand: round2(fullOnDemand.totalMonthlyCost - chosen.totalMonthlyCost),
    savingsVsFullReserved: round2(fullReserved.totalMonthlyCost - chosen.totalMonthlyCost),
    savingsVsOnDemandPct:
      fullOnDemand.totalMonthlyCost > 0
        ? round2(
            ((fullOnDemand.totalMonthlyCost - chosen.totalMonthlyCost) /
              fullOnDemand.totalMonthlyCost) *
              100,
          )
        : 0,
    // Mathematical intuition: 0.6 × 24h = 14.4h/day -> reserving pays off when needed >= 15 hrs/day.
    breakevenHoursThreshold: round2(
      ABES_RATE_CARD.reservedIaaS.billedMultiplier * hoursPerDay,
    ),
    curve,
  };
}

function findBreakEvenMonth(
  capex: number,
  monthlyOnPremOpex: number,
  monthlyCloudTotal: number,
  horizonMonths: number,
): number | null {
  if (monthlyCloudTotal <= monthlyOnPremOpex) {
    return null;
  }
  const month = Math.ceil(capex / (monthlyCloudTotal - monthlyOnPremOpex) - 1e-9);
  return month <= horizonMonths ? Math.max(1, month) : null;
}

/**
 * Bonus Feature #1: Cumulative break-even analysis (On-premise vs Cloud over 48 months).
 */
export function computeBreakEven(
  onPremServers: number,
  storageCost: number,
  transferCost: number,
  monthlyTotals: {
    onDemandIaas: number;
    reservedIaas: number;
    paas: number;
    mixedPlan: number;
  },
): BreakEvenResult {
  const horizonMonths = SYSTEM_PARAMS.breakEvenHorizonMonths;
  const onPremUpfrontCapex = round2(
    onPremServers * ABES_RATE_CARD.onPremise.upfrontCostPerServer,
  );
  const onPremMonthlyOpex = round2(
    onPremServers * ABES_RATE_CARD.onPremise.monthlyPowerAndUpkeepPerServer +
      storageCost +
      transferCost,
  );

  const series: BreakEvenPoint[] = [];
  for (let m = 0; m <= horizonMonths; m++) {
    series.push({
      month: m,
      onPremise: round2(onPremUpfrontCapex + m * onPremMonthlyOpex),
      onDemandIaas: round2(m * monthlyTotals.onDemandIaas),
      reservedIaas: round2(m * monthlyTotals.reservedIaas),
      paas: round2(m * monthlyTotals.paas),
      mixedPlan: round2(m * monthlyTotals.mixedPlan),
    });
  }

  const breakEvenMonths = {
    onDemandIaas: findBreakEvenMonth(
      onPremUpfrontCapex,
      onPremMonthlyOpex,
      monthlyTotals.onDemandIaas,
      horizonMonths,
    ),
    reservedIaas: findBreakEvenMonth(
      onPremUpfrontCapex,
      onPremMonthlyOpex,
      monthlyTotals.reservedIaas,
      horizonMonths,
    ),
    paas: findBreakEvenMonth(
      onPremUpfrontCapex,
      onPremMonthlyOpex,
      monthlyTotals.paas,
      horizonMonths,
    ),
    mixedPlan: findBreakEvenMonth(
      onPremUpfrontCapex,
      onPremMonthlyOpex,
      monthlyTotals.mixedPlan,
      horizonMonths,
    ),
  };

  const cloudCandidates = [
    { label: "On-demand IaaS", cost: monthlyTotals.onDemandIaas, be: breakEvenMonths.onDemandIaas },
    { label: "Reserved IaaS", cost: monthlyTotals.reservedIaas, be: breakEvenMonths.reservedIaas },
    { label: "PaaS", cost: monthlyTotals.paas, be: breakEvenMonths.paas },
    { label: "Mixed IaaS Plan", cost: monthlyTotals.mixedPlan, be: breakEvenMonths.mixedPlan },
  ].sort((a, b) => a.cost - b.cost);

  return {
    horizonMonths,
    onPremServers,
    onPremUpfrontCapex,
    onPremMonthlyOpex,
    breakEvenMonths: {
      ...breakEvenMonths,
      cheapestCloud: cloudCandidates[0].be,
    },
    cheapestCloudLabel: cloudCandidates[0].label,
    series,
  };
}

function formatInrSimple(value: number): string {
  return `₹${Math.round(value).toLocaleString("en-IN")}`;
}

/**
 * Deterministic transparent rule engine — matches DECISION_RULES on /how-we-decide.
 */
function buildRecommendation(
  input: WorkloadInput,
  burstFactor: number,
  costComparison: EstimateResponse["costComparison"],
  mixedPlan: MixedPlanResult,
  elasticity: ElasticitySummary,
  breakEven: BreakEvenResult,
): RecommendationResult {
  const warnings: string[] = [];
  const insights: string[] = [];

  const paasTotal = costComparison.paas.totalMonthlyCost;
  const iaasTotal = costComparison.onDemandIaas.totalMonthlyCost;
  const saasTotal = costComparison.saas.totalMonthlyCost;

  // --- SERVICE MODEL (SM-1..SM-4) ---
  let serviceModel: ServiceModel;
  let serviceModelRuleId: string;
  let serviceModelReason: string;

  if (input.osControlNeeded) {
    serviceModel = "IaaS";
    serviceModelRuleId = "SM-1";
    serviceModelReason =
      "You indicated OS-level control is required (root access, custom kernel drivers, or legacy OS binaries). Only IaaS exposes the operating system layer, using " +
      `${elasticity.vmLabel} (${elasticity.effectiveCapacityRps} req/s effective capacity at ${elasticity.targetUtilisationPct}% target utilisation).`;
  } else if (input.workloadType === "erp-crm") {
    serviceModel = "SaaS";
    serviceModelRuleId = "SM-2";
    serviceModelReason =
      `Standard ERP/CRM workloads fit turnkey SaaS (₹${ABES_RATE_CARD.saas.pricePerUserPerMonth}/user/month × ${input.users} users = ${formatInrSimple(costComparison.saas.computeCost)} compute), eliminating server patching and scaling toil.`;
    if (saasTotal > paasTotal * 1.5) {
      warnings.push(
        `Cost advisory: SaaS (${formatInrSimple(saasTotal)}/mo) is significantly pricier than PaaS (${formatInrSimple(paasTotal)}/mo) for ${input.users} users. Consider a custom or open-source ERP deployed on PaaS if budget matters most.`,
      );
    }
  } else if (saasTotal <= Math.min(paasTotal, iaasTotal)) {
    serviceModel = "SaaS";
    serviceModelRuleId = "SM-3";
    serviceModelReason =
      `With no OS-level control needed, SaaS (${formatInrSimple(saasTotal)}/mo) is equal to or cheaper than both PaaS (${formatInrSimple(paasTotal)}/mo) and on-demand IaaS (${formatInrSimple(iaasTotal)}/mo), while delivering unlimited traffic capacity and zero ops overhead.`;
  } else {
    serviceModel = "PaaS";
    serviceModelRuleId = "SM-4";
    serviceModelReason =
      `No OS-level control is required, and PaaS (${formatInrSimple(paasTotal)}/mo at 150 req/s per instance) avoids VM administration while substantially beating per-user SaaS pricing (${formatInrSimple(saasTotal)}/mo for ${input.users} users).`;
  }

  // --- DEPLOYMENT MODEL (DM-1..DM-5) ---
  let deploymentModel: DeploymentModel;
  let deploymentModelRuleId: string;
  let deploymentModelReason: string;
  const beCheapest = breakEven.breakEvenMonths.cheapestCloud;

  if (input.sharedWithPartnerOrgs) {
    deploymentModel = "Community Cloud";
    deploymentModelRuleId = "DM-1";
    deploymentModelReason =
      "Your workload is shared with partner organisations/consortium members (e.g., affiliated colleges or research labs). Community Cloud pools infrastructure under shared governance and compliance.";
  } else if (
    input.dataMustStayOnCampus &&
    burstFactor >= DECISION_THRESHOLDS.burstRatioForHybrid
  ) {
    deploymentModel = "Hybrid Cloud";
    deploymentModelRuleId = "DM-2";
    deploymentModelReason =
      `Data must stay on campus, yet traffic is bursty (peak/average ratio ${burstFactor.toFixed(2)}× >= ${DECISION_THRESHOLDS.burstRatioForHybrid.toFixed(1)}×). Keep sensitive storage in a private campus tier and burst stateless compute onto public cloud to avoid paying for idle peak hardware.`;
  } else if (input.dataMustStayOnCampus) {
    deploymentModel = "Private Cloud";
    deploymentModelRuleId = "DM-3";
    deploymentModelReason =
      `Data residency requires on-campus hosting and traffic is steady (peak/average ratio ${burstFactor.toFixed(2)}× < ${DECISION_THRESHOLDS.burstRatioForHybrid.toFixed(1)}×), making a dedicated Private Cloud cluster practical and compliant.`;
  } else if (
    burstFactor < DECISION_THRESHOLDS.steadyRatioForOwnership &&
    beCheapest !== null &&
    beCheapest <= DECISION_THRESHOLDS.ownershipBreakEvenMonths
  ) {
    deploymentModel = "Hybrid Cloud";
    deploymentModelRuleId = "DM-4";
    deploymentModelReason =
      `Your load is exceptionally flat (peak/avg ${burstFactor.toFixed(2)}× < ${DECISION_THRESHOLDS.steadyRatioForOwnership}) and on-premise breaks even in just ${beCheapest} months vs ${breakEven.cheapestCloudLabel}. Run the steady base on owned hardware and keep public cloud for DR and overflow bursts.`;
  } else {
    deploymentModel = "Public Cloud";
    deploymentModelRuleId = "DM-5";
    deploymentModelReason =
      `No campus residency rule applies. Public Cloud provides on-demand self-service, measured billing, zero upfront CapEx (saving ${formatInrSimple(breakEven.onPremUpfrontCapex)} upfront vs on-premise), and elastic auto-scaling.`;
  }

  // Cheapest monthly cost option across all 5 + Mixed Plan
  const allPriced = [
    {
      id: "onDemandIaas" as const,
      label: costComparison.onDemandIaas.label,
      total: costComparison.onDemandIaas.totalMonthlyCost,
    },
    {
      id: "reservedIaas" as const,
      label: costComparison.reservedIaas.label,
      total: costComparison.reservedIaas.totalMonthlyCost,
    },
    {
      id: "paas" as const,
      label: costComparison.paas.label,
      total: costComparison.paas.totalMonthlyCost,
    },
    {
      id: "saas" as const,
      label: costComparison.saas.label,
      total: costComparison.saas.totalMonthlyCost,
    },
    {
      id: "onPremise" as const,
      label: costComparison.onPremise.label,
      total: costComparison.onPremise.totalMonthlyCost,
    },
    {
      id: "mixedPlan" as const,
      label: `Mixed IaaS (${mixedPlan.optimalReservedInstances}R + On-Demand)`,
      total: mixedPlan.totalMonthlyCost,
    },
  ].sort((a, b) => a.total - b.total);

  // Smart insights
  if (elasticity.slaBreachHours > 0) {
    warnings.push(
      `Elasticity alert: ${elasticity.slaBreachHours} SLA breach hour(s) caused by the ${elasticity.scaleUpDelayHours}-hour scale-up delay (${elasticity.hardOverloadHours} hard overload >100% capacity). Pre-warming instances ahead of peaks costs ~${formatInrSimple(elasticity.predictivePreWarmExtraMonthly)}/mo extra.`,
    );
  }
  if (mixedPlan.savingsVsOnDemand > 0) {
    insights.push(
      `Mixed Plan saves ${formatInrSimple(mixedPlan.savingsVsOnDemand)}/mo (${mixedPlan.savingsVsOnDemandPct}%) vs pure on-demand IaaS by reserving ${mixedPlan.optimalReservedInstances} base instance(s) and bursting up to ${mixedPlan.maxOnDemandPeakInstances} on-demand.`,
    );
  }
  if (elasticity.overProvisioningWastePct > 0) {
    insights.push(
      `Elastic scaling avoids ${elasticity.overProvisioningWastePct}% over-provisioning waste vs fixed peak sizing, saving ${formatInrSimple(elasticity.moneySavedByScalingMonthly)}/mo in compute.`,
    );
  }
  if (beCheapest !== null) {
    insights.push(
      `On-premise breaks even with ${breakEven.cheapestCloudLabel} at month ${beCheapest} after ${formatInrSimple(breakEven.onPremUpfrontCapex)} upfront CapEx.`,
    );
  } else {
    insights.push(
      `On-premise never breaks even within ${breakEven.horizonMonths} months against ${breakEven.cheapestCloudLabel} under this workload.`,
    );
  }

  const alternatives: RecommendationResult["alternatives"] = [];
  if (serviceModel !== "IaaS") {
    alternatives.push({
      model: "IaaS",
      whyNotPrimary:
        "Requires manual OS patching and tuning; only choose if kernel/OS-level access is needed or to unlock Reserved/Mixed instance savings.",
    });
  }
  if (serviceModel !== "PaaS") {
    alternatives.push({
      model: "PaaS",
      whyNotPrimary: input.osControlNeeded
        ? "Does not expose OS-level root control required by this workload."
        : `Costs ${formatInrSimple(paasTotal)}/mo vs recommended ${serviceModel} choice.`,
    });
  }
  if (serviceModel !== "SaaS") {
    alternatives.push({
      model: "SaaS",
      whyNotPrimary: input.osControlNeeded
        ? "Closed platform without OS control."
        : `Per-user pricing (${formatInrSimple(saasTotal)}/mo for ${input.users} users) exceeds elastic compute pricing.`,
    });
  }

  return {
    serviceModel,
    serviceModelRuleId,
    serviceModelReason,
    deploymentModel,
    deploymentModelRuleId,
    deploymentModelReason,
    cheapestCostOptionId: allPriced[0].id,
    cheapestCostOptionLabel: allPriced[0].label,
    cheapestMonthlyTotal: allPriced[0].total,
    warnings,
    insights,
    alternatives,
  };
}

/**
 * Master CloudWise estimator — pure, deterministic, stateless.
 * Powers the interactive UI, POST /api/estimate, scenario persistence, and PDF export.
 */
export function runCloudWiseEstimate(rawInput: WorkloadInput): EstimateResponse {
  const input: WorkloadInput = {
    ...rawInput,
    name: rawInput.name?.trim() || "Untitled Workload",
    sharedWithPartnerOrgs: rawInput.sharedWithPartnerOrgs ?? false,
    workloadType: rawInput.workloadType ?? "custom",
    selectedVmSize: rawInput.selectedVmSize ?? "auto",
  };

  const curve = input.trafficCurve.map((v) => Math.max(0, Number(v)));
  const peakRps = round2(Math.max(...curve));
  const minRps = round2(Math.min(...curve));
  const avgRps = round2(curve.reduce((sum, v) => sum + v, 0) / curve.length);
  const burstFactor = avgRps > 0 ? round2(peakRps / avgRps) : 1;
  const totalDailyRequests = Math.round(curve.reduce((sum, v) => sum + v * 3600, 0));
  const peakHour = curve.indexOf(Math.max(...curve));
  const troughHour = curve.indexOf(Math.min(...curve));

  const storageCost = round2(input.storageGb * ABES_RATE_CARD.storagePricePerGbMonth);
  const transferCost = round2(
    input.dataOutGb * ABES_RATE_CARD.dataTransferOutPricePerGb,
  );

  // Evaluate ALL 3 IaaS VM sizes (Small, Medium, Large) so granularity waste is visible.
  const sizes: VmSizeKey[] = ["small", "medium", "large"];
  const vmEvalsRaw = sizes.map((size) => {
    const spec = ABES_RATE_CARD.iaas[size];
    const sim = simulateElasticity(curve, spec.capacityRps, spec.pricePerHour, size, spec.label);
    const reservedComputeMonthly = round2(
      sim.peakInstances *
        spec.pricePerHour *
        ABES_RATE_CARD.reservedIaaS.billedMultiplier *
        SYSTEM_PARAMS.hoursPerMonth,
    );
    const mixed = optimizeMixedPlan(curve, size, storageCost, transferCost);
    return {
      sim,
      eval: {
        size,
        label: spec.label,
        specs: spec.specs,
        pricePerHour: spec.pricePerHour,
        capacityRps: spec.capacityRps,
        effectiveCapacityRps: sim.effectiveCapacityRps,
        peakInstances: sim.peakInstances,
        elasticInstanceHoursPerDay: sim.elasticInstanceHoursPerDay,
        onDemandComputeMonthly: sim.elasticMonthlyComputeCost,
        reservedComputeMonthly,
        mixedOptimalReserved: mixed.optimalReservedInstances,
        mixedTotalComputeMonthly: round2(
          mixed.reservedMonthlyCompute + mixed.onDemandMonthlyCompute,
        ),
        onDemandTotalMonthly: round2(
          sim.elasticMonthlyComputeCost + storageCost + transferCost,
        ),
        overProvisioningWastePct: sim.overProvisioningWastePct,
        isCheapestOnDemand: false as boolean,
      } satisfies VmSizeEvaluation,
    };
  });

  // Tie-break by smallest VM size (lowest rounding waste granularity).
  const cheapestIdx = vmEvalsRaw.reduce(
    (best, cur, idx, arr) =>
      cur.eval.onDemandTotalMonthly < arr[best].eval.onDemandTotalMonthly - 1e-6
        ? idx
        : best,
    0,
  );
  vmEvalsRaw[cheapestIdx].eval.isCheapestOnDemand = true;

  const chosenVmSize: VmSizeKey =
    input.selectedVmSize === "auto"
      ? vmEvalsRaw[cheapestIdx].eval.size
      : input.selectedVmSize!;

  const chosenVmEntry = vmEvalsRaw.find((v) => v.eval.size === chosenVmSize)!;
  const elasticity = chosenVmEntry.sim;
  const chosenVmSpec = ABES_RATE_CARD.iaas[chosenVmSize];

  // PaaS simulation (150 req/s, ₹6/hr)
  const paasElasticity = simulateElasticity(
    curve,
    ABES_RATE_CARD.paas.capacityRps,
    ABES_RATE_CARD.paas.pricePerHour,
    "small", // metadata placeholder for type compatibility
    ABES_RATE_CARD.paas.label,
  );

  // Reserved IaaS (peak capacity covered 24×7 at 40% off for all 720 hours)
  const reservedPeakCompute = round2(
    elasticity.peakInstances *
      chosenVmSpec.pricePerHour *
      ABES_RATE_CARD.reservedIaaS.billedMultiplier *
      SYSTEM_PARAMS.hoursPerMonth,
  );

  // SaaS subscription (₹150/user/month)
  const saasCompute = round2(input.users * ABES_RATE_CARD.saas.pricePerUserPerMonth);

  // On-premise server (= VM Large, 400 req/s, ₹2,40,000 / 36 + ₹3,000/month power & upkeep)
  const onPremServers = computeInstancesNeeded(
    peakRps,
    ABES_RATE_CARD.onPremise.capacityRps,
  );
  const amortisedPerServer =
    ABES_RATE_CARD.onPremise.upfrontCostPerServer /
    ABES_RATE_CARD.onPremise.amortisationMonths;
  const onPremAmortisedMonthly = round2(onPremServers * amortisedPerServer);
  const onPremPowerMonthly = round2(
    onPremServers * ABES_RATE_CARD.onPremise.monthlyPowerAndUpkeepPerServer,
  );
  const onPremComputeMonthly = round2(onPremAmortisedMonthly + onPremPowerMonthly);
  const onPremUpfrontCapex = round2(
    onPremServers * ABES_RATE_CARD.onPremise.upfrontCostPerServer,
  );

  const avgIaasUnits = round2(elasticity.elasticInstanceHoursPerDay / SYSTEM_PARAMS.hoursPerDay);
  const avgPaasUnits = round2(
    paasElasticity.elasticInstanceHoursPerDay / SYSTEM_PARAMS.hoursPerDay,
  );

  const costComparison: EstimateResponse["costComparison"] = {
    onDemandIaas: {
      id: "onDemandIaas",
      label: `On-Demand ${chosenVmSpec.label}`,
      serviceModel: "IaaS",
      subtitle: `${chosenVmSpec.specs} · elastic hourly billing`,
      computeCost: elasticity.elasticMonthlyComputeCost,
      storageCost,
      transferCost,
      totalMonthlyCost: round2(elasticity.elasticMonthlyComputeCost + storageCost + transferCost),
      unitPriceLabel: `₹${chosenVmSpec.pricePerHour}/hr per VM`,
      effectiveCapacityPerInstance: elasticity.effectiveCapacityRps,
      peakUnits: elasticity.peakInstances,
      avgUnits: avgIaasUnits,
      notes: `${elasticity.elasticInstanceHoursPerDay} VM-hrs/day × 30 days = ${elasticity.elasticInstanceHoursPerDay * 30} VM-hrs/month`,
    },
    reservedIaas: {
      id: "reservedIaas",
      label: `Reserved ${chosenVmSpec.label}`,
      serviceModel: "IaaS",
      subtitle: "40% discount · 720 hrs/mo fixed for peak",
      computeCost: reservedPeakCompute,
      storageCost,
      transferCost,
      totalMonthlyCost: round2(reservedPeakCompute + storageCost + transferCost),
      unitPriceLabel: `₹${round2(chosenVmSpec.pricePerHour * 0.6)}/hr × 720 hrs`,
      effectiveCapacityPerInstance: elasticity.effectiveCapacityRps,
      peakUnits: elasticity.peakInstances,
      avgUnits: elasticity.peakInstances,
      notes: `${elasticity.peakInstances} reserved VM(s) cover peak 24×7 with zero scale-up delay`,
    },
    paas: {
      id: "paas",
      label: "PaaS App Instances",
      serviceModel: "PaaS",
      subtitle: "Managed runtime · scales 1 instance at a time",
      computeCost: paasElasticity.elasticMonthlyComputeCost,
      storageCost,
      transferCost,
      totalMonthlyCost: round2(
        paasElasticity.elasticMonthlyComputeCost + storageCost + transferCost,
      ),
      unitPriceLabel: `₹${ABES_RATE_CARD.paas.pricePerHour}/hr per instance`,
      effectiveCapacityPerInstance: paasElasticity.effectiveCapacityRps,
      peakUnits: paasElasticity.peakInstances,
      avgUnits: avgPaasUnits,
      notes: `${paasElasticity.elasticInstanceHoursPerDay} inst-hrs/day × 30 days = ${paasElasticity.elasticInstanceHoursPerDay * 30} inst-hrs/month`,
    },
    saas: {
      id: "saas",
      label: "SaaS Subscription",
      serviceModel: "SaaS",
      subtitle: "Per-user flat rate · unlimited req/s capacity",
      computeCost: saasCompute,
      storageCost,
      transferCost,
      totalMonthlyCost: round2(saasCompute + storageCost + transferCost),
      unitPriceLabel: `₹${ABES_RATE_CARD.saas.pricePerUserPerMonth}/user/month`,
      effectiveCapacityPerInstance: null,
      peakUnits: input.users,
      avgUnits: input.users,
      notes: "Storage & egress applied uniformly from ABES rate card for apples-to-apples comparison",
    },
    onPremise: {
      id: "onPremise",
      label: "On-Premise Server",
      serviceModel: "On-Premise",
      subtitle: "Equivalent to VM Large · 36-mo amortisation",
      computeCost: onPremComputeMonthly,
      storageCost,
      transferCost,
      totalMonthlyCost: round2(onPremComputeMonthly + storageCost + transferCost),
      unitPriceLabel: "₹2,40,000/36 mo + ₹3,000/mo",
      effectiveCapacityPerInstance: round2(
        ABES_RATE_CARD.onPremise.capacityRps * SYSTEM_PARAMS.targetUtilisation,
      ),
      peakUnits: onPremServers,
      avgUnits: onPremServers,
      notes: `${onPremServers} physical server(s) sized for peak (${formatInrSimple(onPremUpfrontCapex)} upfront CapEx)`,
      amortisedHardwareMonthly: onPremAmortisedMonthly,
      powerAndUpkeepMonthly: onPremPowerMonthly,
      upfrontCapex: onPremUpfrontCapex,
    },
  };

  const mixedPlan = optimizeMixedPlan(curve, chosenVmSize, storageCost, transferCost);

  const breakEven = computeBreakEven(onPremServers, storageCost, transferCost, {
    onDemandIaas: costComparison.onDemandIaas.totalMonthlyCost,
    reservedIaas: costComparison.reservedIaas.totalMonthlyCost,
    paas: costComparison.paas.totalMonthlyCost,
    mixedPlan: mixedPlan.totalMonthlyCost,
  });

  const recommendation = buildRecommendation(
    input,
    burstFactor,
    costComparison,
    mixedPlan,
    elasticity,
    breakEven,
  );

  return {
    parameters: {
      targetUtilisation: SYSTEM_PARAMS.targetUtilisation,
      minInstances: SYSTEM_PARAMS.minInstances,
      scaleUpDelayHours: SYSTEM_PARAMS.scaleUpDelayHours,
      daysPerMonth: SYSTEM_PARAMS.daysPerMonth,
      hoursPerMonth: SYSTEM_PARAMS.hoursPerMonth,
      rollNo: HACKATHON_META.rollNo,
      problemNumber: HACKATHON_META.problemNumber,
    },
    workloadSummary: {
      name: input.name!,
      users: input.users,
      storageGb: round2(input.storageGb),
      dataOutGb: round2(input.dataOutGb),
      osControlNeeded: input.osControlNeeded,
      dataMustStayOnCampus: input.dataMustStayOnCampus,
      sharedWithPartnerOrgs: input.sharedWithPartnerOrgs!,
      workloadType: input.workloadType!,
      selectedVmSize: input.selectedVmSize!,
      chosenIaasVmSize: chosenVmSize,
      peakRps,
      avgRps,
      minRps,
      burstFactor,
      totalDailyRequests,
      peakHour,
      troughHour,
      trafficCurve: curve,
    },
    recommendation,
    costComparison,
    vmSizeBreakdown: vmEvalsRaw.map((v) => v.eval),
    elasticity,
    paasElasticity,
    mixedPlan,
    breakEven,
  };
}
