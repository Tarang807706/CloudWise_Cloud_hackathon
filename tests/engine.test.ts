import { describe, expect, it } from "vitest";
import {
  computeBreakEven,
  computeInstancesNeeded,
  optimizeMixedPlan,
  runCloudWiseEstimate,
  simulateElasticity,
} from "@/lib/engine";
import { parseWorkloadRuleBased } from "@/lib/ai-parser";
import { getTemplateById } from "@/lib/templates";
import { workloadInputSchema } from "@/lib/validation";
import { ABES_RATE_CARD, SYSTEM_PARAMS } from "@/config/cloudwise";

describe("Page 1 System Parameters & Instance Formula", () => {
  it("uses exact official Page 1 system parameters", () => {
    expect(SYSTEM_PARAMS.targetUtilisation).toBe(0.7);
    expect(SYSTEM_PARAMS.minInstances).toBe(1);
    expect(SYSTEM_PARAMS.scaleUpDelayHours).toBe(1);
    expect(SYSTEM_PARAMS.daysPerMonth).toBe(30);
    expect(SYSTEM_PARAMS.hoursPerMonth).toBe(720);
  });

  it("enforces ceiling(rps / (cap * 0.7)) and minimum 1 instance", () => {
    // 0 req/s still requires minimum 1 instance
    expect(computeInstancesNeeded(0, 100)).toBe(1);
    // Exact boundary: 200 * 0.7 = 140 req/s -> exactly 1 instance (not 2 due to float precision)
    expect(computeInstancesNeeded(140, 200)).toBe(1);
    expect(computeInstancesNeeded(141, 200)).toBe(2);
    // Small VM (100 * 0.7 = 70 effective)
    expect(computeInstancesNeeded(70, 100)).toBe(1);
    expect(computeInstancesNeeded(71, 100)).toBe(2);
    expect(computeInstancesNeeded(280, 400)).toBe(1);
    expect(computeInstancesNeeded(281, 400)).toBe(2);
  });
});

describe("ABES Cloud Rate Card & Monthly Cost Calculations", () => {
  it("calculates exact 30-day monthly costs for a flat 140 req/s workload", () => {
    const flatCurve = Array.from({ length: 24 }, () => 140);
    const est = runCloudWiseEstimate({
      name: "Flat Math Verification",
      users: 100,
      trafficCurve: flatCurve,
      storageGb: 100,
      dataOutGb: 50,
      osControlNeeded: false,
      dataMustStayOnCampus: false,
      selectedVmSize: "medium",
    });

    // Storage: 100 * 2 = 200; Transfer: 50 * 5 = 250
    expect(est.costComparison.onDemandIaas.storageCost).toBe(200);
    expect(est.costComparison.onDemandIaas.transferCost).toBe(250);

    // Medium VM: 140 / (200 * 0.7) = 1 VM every hour -> 720 * ₹8 = ₹5,760 compute
    expect(est.costComparison.onDemandIaas.computeCost).toBe(5760);
    expect(est.costComparison.onDemandIaas.totalMonthlyCost).toBe(5760 + 200 + 250);

    // Reserved Medium VM: 40% off * 720 * ₹8 = ₹3,456 compute
    expect(est.costComparison.reservedIaas.computeCost).toBe(3456);
    expect(est.costComparison.reservedIaas.totalMonthlyCost).toBe(3456 + 200 + 250);

    // PaaS: ceil(140 / (150 * 0.7)) = ceil(1.333) = 2 instances -> 2 * 720 * ₹6 = ₹8,640
    expect(est.costComparison.paas.computeCost).toBe(8640);
    expect(est.costComparison.paas.totalMonthlyCost).toBe(8640 + 200 + 250);

    // SaaS: 100 users * ₹150 = ₹15,000
    expect(est.costComparison.saas.computeCost).toBe(15000);
    expect(est.costComparison.saas.totalMonthlyCost).toBe(15000 + 200 + 250);

    // On-premise: ceil(140 / (400 * 0.7)) = 1 server -> 240000/36 + 3000 = 9666.67
    expect(est.costComparison.onPremise.computeCost).toBeCloseTo(
      ABES_RATE_CARD.onPremise.upfrontCostPerServer / 36 + 3000,
      2,
    );
    expect(est.costComparison.onPremise.upfrontCapex).toBe(240000);

    // Flat load has 0 waste, 0 savings, 0 SLA breaches
    expect(est.elasticity.overProvisioningWastePct).toBe(0);
    expect(est.elasticity.moneySavedByScalingMonthly).toBe(0);
    expect(est.elasticity.slaBreachHours).toBe(0);
  });
});

describe("Elasticity Simulator & 1-Hour Scale-Up Delay", () => {
  it("detects exact SLA breach hours and distinguishes soft target breach vs hard overload", () => {
    // Small VM: 100 raw, 70 effective.
    // h=0: 30 (1 inst, steady)
    // h=1: 85 (needs 2, active 1 -> 85% demand = SOFT target breach!)
    // h=2: 85 (arriving +1 -> active 2 -> OK)
    // h=3: 220 (needs 4, active 2 -> 110% demand = HARD overload!)
    // h=4: 220 (arriving +2 -> active 4 -> OK)
    // h=5..23: 30 (scale-in to 1 -> OK)
    const curve = [30, 85, 85, 220, 220, ...Array.from({ length: 19 }, () => 30)];
    const sim = simulateElasticity(curve, 100, 4, "small", "IaaS VM Small");

    expect(sim.peakInstances).toBe(4);
    expect(sim.slaBreachHours).toBe(2);
    expect(sim.hardOverloadHours).toBe(1);
    expect(sim.breachHourIndices).toEqual([1, 3]);
    expect(sim.hourly[1].breachSeverity).toBe("target");
    expect(sim.hourly[3].breachSeverity).toBe("overload");
    expect(sim.hourly[3].droppedRps).toBe(20);
    expect(sim.totalScaleOutEvents).toBe(2);
    expect(sim.totalScaleInEvents).toBe(1);
    expect(sim.overProvisioningWastePct).toBeGreaterThan(60);
    expect(sim.moneySavedByScalingMonthly).toBeGreaterThan(0);
  });
});

describe("Recommendation Engine — All Service & Deployment Models", () => {
  it("recommends IaaS (SM-1) when OS-level control is required", () => {
    const est = runCloudWiseEstimate(getTemplateById("legacy-lab-vm")!.workload);
    expect(est.recommendation.serviceModel).toBe("IaaS");
    expect(est.recommendation.serviceModelRuleId).toBe("SM-1");
    expect(est.recommendation.deploymentModel).toBe("Public Cloud");
  });

  it("recommends SaaS (SM-2) + Hybrid Cloud (DM-2) for bursty on-campus College ERP", () => {
    const est = runCloudWiseEstimate(getTemplateById("college-erp")!.workload);
    expect(est.recommendation.serviceModel).toBe("SaaS");
    expect(est.recommendation.serviceModelRuleId).toBe("SM-2");
    expect(est.recommendation.deploymentModel).toBe("Hybrid Cloud");
    expect(est.recommendation.deploymentModelRuleId).toBe("DM-2");
  });

  it("recommends SaaS (SM-3) for small startup MVP on cost fit", () => {
    const est = runCloudWiseEstimate(getTemplateById("startup-saas-mvp")!.workload);
    expect(est.recommendation.serviceModel).toBe("SaaS");
    expect(est.recommendation.serviceModelRuleId).toBe("SM-3");
  });

  it("recommends PaaS (SM-4) + Public Cloud (DM-5) for Food Delivery", () => {
    const est = runCloudWiseEstimate(getTemplateById("food-delivery")!.workload);
    expect(est.recommendation.serviceModel).toBe("PaaS");
    expect(est.recommendation.serviceModelRuleId).toBe("SM-4");
    expect(est.recommendation.deploymentModel).toBe("Public Cloud");
    expect(est.recommendation.deploymentModelRuleId).toBe("DM-5");
  });

  it("recommends Private Cloud (DM-3) for steady on-campus Hospital Records", () => {
    const est = runCloudWiseEstimate(getTemplateById("hospital-records")!.workload);
    expect(est.recommendation.deploymentModel).toBe("Private Cloud");
    expect(est.recommendation.deploymentModelRuleId).toBe("DM-3");
  });

  it("recommends Community Cloud (DM-1) when shared with partner orgs", () => {
    const est = runCloudWiseEstimate(getTemplateById("aktu-consortium")!.workload);
    expect(est.recommendation.deploymentModel).toBe("Community Cloud");
    expect(est.recommendation.deploymentModelRuleId).toBe("DM-1");
  });
});

describe("Bonus Features: Mixed Plan Optimizer & Break-Even Analysis", () => {
  it("finds a mixed plan <= both pure on-demand and pure reserved", () => {
    const food = getTemplateById("food-delivery")!.workload;
    const mixed = optimizeMixedPlan(food.trafficCurve, "small", 700, 4500);
    const pureOd = mixed.curve[0].totalMonthlyCost;
    const pureRes = mixed.curve[mixed.curve.length - 1].totalMonthlyCost;
    expect(mixed.totalMonthlyCost).toBeLessThanOrEqual(pureOd + 0.01);
    expect(mixed.totalMonthlyCost).toBeLessThanOrEqual(pureRes + 0.01);
    expect(mixed.curve.filter((p) => p.isOptimal)).toHaveLength(1);
    expect(mixed.breakevenHoursThreshold).toBeCloseTo(14.4, 2);
  });

  it("computes exact break-even crossover month and handles never case", () => {
    const be = computeBreakEven(1, 0, 0, {
      onDemandIaas: 13000,
      reservedIaas: 9000,
      paas: 15000,
      mixedPlan: 11000,
    });
    // CapEx 240,000 / (13,000 - 3,000) = 24 months exact
    expect(be.breakEvenMonths.onDemandIaas).toBe(24);
    // CapEx 240,000 / (15,000 - 3,000) = 20 months exact
    expect(be.breakEvenMonths.paas).toBe(20);

    const never = computeBreakEven(2, 0, 0, {
      onDemandIaas: 4000,
      reservedIaas: 3500,
      paas: 5000,
      mixedPlan: 3800,
    });
    expect(never.breakEvenMonths.onDemandIaas).toBeNull();
    expect(never.breakEvenMonths.cheapestCloud).toBeNull();
  });
});

describe("Validation & Local NLP Fallback Parser", () => {
  it("rejects curves that do not have 24 hours or contain negatives", () => {
    const badLen = workloadInputSchema.safeParse({
      users: 10,
      trafficCurve: [10, 20, 30],
      storageGb: 10,
      dataOutGb: 10,
      osControlNeeded: false,
      dataMustStayOnCampus: false,
    });
    expect(badLen.success).toBe(false);

    const badNeg = workloadInputSchema.safeParse({
      users: 10,
      trafficCurve: Array.from({ length: 24 }, (_, i) => (i === 5 ? -1 : 10)),
      storageGb: 10,
      dataOutGb: 10,
      osControlNeeded: false,
      dataMustStayOnCampus: false,
    });
    expect(badNeg.success).toBe(false);
  });

  it("parses plain-English prompts accurately with local NLP fallback", () => {
    const parsed = parseWorkloadRuleBased(
      "Hospital portal for 600 users with 2 TB storage, 400 GB egress, root OS access, must stay on campus, peak 250 req/s",
    );
    expect(parsed.engine).toBe("rule-based-nlp");
    expect(parsed.workload.users).toBe(600);
    expect(parsed.workload.storageGb).toBe(2000);
    expect(parsed.workload.dataOutGb).toBe(400);
    expect(parsed.workload.osControlNeeded).toBe(true);
    expect(parsed.workload.dataMustStayOnCampus).toBe(true);
    expect(parsed.workload.trafficCurve).toHaveLength(24);
    expect(Math.max(...parsed.workload.trafficCurve)).toBe(250);
  });
});
