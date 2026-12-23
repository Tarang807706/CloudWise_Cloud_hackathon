/**
 * SINGLE SOURCE OF TRUTH — CloudWise System Parameters & ABES Cloud Rate Card
 *
 * Official values from Cloud Hackathon 2026 · Problem 2 (CloudWise), Page 1.
 * Every student builds with these exact values. Edit ONLY this file during the
 * viva when asked to test a live parameter change (e.g. targetUtilisation,
 * minInstances, or scaleUpDelayHours).
 */

export const HACKATHON_META = {
  rollNo: "2500320101231",
  problemNumber: 2,
  problemName: "CloudWise",
  course: "Fundamental Cloud Computing (25VA302)",
  institution: "ABES Engineering College, Ghaziabad",
} as const;

export const SYSTEM_PARAMS = {
  /** Target CPU utilisation per instance (0.70 = 70%). */
  targetUtilisation: 0.7,
  /** Minimum running instances at every hour of the day. */
  minInstances: 1,
  /** Scale-up delay in hours: newly launched instances serve traffic only from the next hour. */
  scaleUpDelayHours: 1,
  /** Standard billing month length (30 days × 24 hours = 720 hours). */
  daysPerMonth: 30,
  hoursPerDay: 24,
  hoursPerMonth: 720,
  /** Break-even chart horizon in months. */
  breakEvenHorizonMonths: 48,
} as const;

export type VmSizeKey = "small" | "medium" | "large";

export interface VmSpec {
  key: VmSizeKey;
  label: string;
  shortLabel: string;
  specs: string;
  vcpu: number;
  ramGb: number;
  pricePerHour: number;
  capacityRps: number;
}

export const ABES_RATE_CARD = {
  currency: "INR",
  currencySymbol: "₹",
  providerName: "ABES Cloud (Fictional Rate Card)",
  iaas: {
    small: {
      key: "small",
      label: "IaaS VM Small",
      shortLabel: "Small (2 vCPU, 4 GB)",
      specs: "2 vCPU, 4 GB RAM",
      vcpu: 2,
      ramGb: 4,
      pricePerHour: 4,
      capacityRps: 100,
    },
    medium: {
      key: "medium",
      label: "IaaS VM Medium",
      shortLabel: "Medium (4 vCPU, 8 GB)",
      specs: "4 vCPU, 8 GB RAM",
      vcpu: 4,
      ramGb: 8,
      pricePerHour: 8,
      capacityRps: 200,
    },
    large: {
      key: "large",
      label: "IaaS VM Large",
      shortLabel: "Large (8 vCPU, 16 GB)",
      specs: "8 vCPU, 16 GB RAM",
      vcpu: 8,
      ramGb: 16,
      pricePerHour: 16,
      capacityRps: 400,
    },
  } satisfies Record<VmSizeKey, VmSpec>,

  /** Reserved IaaS (any size): 40% off on-demand rate, billed for all 720 hours/month. */
  reservedIaaS: {
    discountFraction: 0.4,
    billedMultiplier: 0.6,
    billedHoursPerMonth: 720,
    description: "40% off, charged for all 720 hours of the month",
  },

  /** PaaS app instance: ₹6 per hour, 150 req/s, scales one instance at a time. */
  paas: {
    label: "PaaS App Instance",
    pricePerHour: 6,
    capacityRps: 150,
    description: "Managed runtime, scales one instance at a time",
  },

  /** SaaS subscription: ₹150 per user per month, unlimited traffic capacity. */
  saas: {
    label: "SaaS Subscription",
    pricePerUserPerMonth: 150,
    capacityDescription: "Unlimited",
  },

  /** On-premise server (= VM Large): ₹2,40,000 one-time over 36 months + ₹3,000/mo power & upkeep. */
  onPremise: {
    label: "On-Premise Server (= VM Large)",
    upfrontCostPerServer: 240000,
    amortisationMonths: 36,
    monthlyPowerAndUpkeepPerServer: 3000,
    capacityRps: 400,
    equivalentVm: "large" as VmSizeKey,
  },

  /** Storage: ₹2 per GB-month. */
  storagePricePerGbMonth: 2,

  /** Data transfer out (egress): ₹5 per GB. */
  dataTransferOutPricePerGb: 5,
} as const;

export const DECISION_THRESHOLDS = {
  /** Peak-to-average traffic ratio considered bursty for Hybrid vs Private decisions. */
  burstRatioForHybrid: 2.0,
  /** Peak-to-average ratio considered steady enough to consider hardware ownership. */
  steadyRatioForOwnership: 1.3,
  /** On-premise break-even threshold (months) suggesting Hybrid ownership for steady non-campus loads. */
  ownershipBreakEvenMonths: 18,
} as const;

export interface DecisionRuleDefinition {
  id: string;
  category: "service" | "deployment";
  priority: number;
  conditionSummary: string;
  outcome: string;
  rationale: string;
  syllabusConcept: string;
  sampleTemplateId: string;
}

/**
 * Complete rule catalog rendered on /how-we-decide and referenced by the engine.
 * Rules are evaluated strictly in priority order (first match wins).
 */
export const DECISION_RULES: DecisionRuleDefinition[] = [
  {
    id: "SM-1",
    category: "service",
    priority: 1,
    conditionSummary: "OS-level control needed = true",
    outcome: "IaaS",
    rationale:
      "Root access, custom kernel modules, legacy OS binaries, or bespoke networking require Infrastructure as a Service — only IaaS exposes the operating system layer.",
    syllabusConcept: "Unit 2 · Service Models (IaaS responsibility boundary)",
    sampleTemplateId: "legacy-lab-vm",
  },
  {
    id: "SM-2",
    category: "service",
    priority: 2,
    conditionSummary:
      "OS-level control = false AND workload type is standard ERP / CRM / collaboration suite",
    outcome: "SaaS",
    rationale:
      "Off-the-shelf business software removes server patching, scaling, and deployment effort completely. Check the cost card if user count is high and a custom PaaS app is cheaper.",
    syllabusConcept: "Unit 2 · Service Models (SaaS turnkey model)",
    sampleTemplateId: "college-erp",
  },
  {
    id: "SM-3",
    category: "service",
    priority: 3,
    conditionSummary:
      "OS-level control = false AND SaaS monthly total <= min(PaaS total, On-demand IaaS total)",
    outcome: "SaaS",
    rationale:
      "When team size is small enough that ₹150/user/month beats or matches PaaS and IaaS compute, SaaS delivers unlimited traffic capacity with zero operations overhead.",
    syllabusConcept: "Unit 3 · Cloud Economics (OpEx vs undifferentiated heavy lifting)",
    sampleTemplateId: "startup-saas-mvp",
  },
  {
    id: "SM-4",
    category: "service",
    priority: 4,
    conditionSummary: "OS-level control = false AND PaaS or IaaS is cheaper than SaaS",
    outcome: "PaaS",
    rationale:
      "Without OS-level needs, Platform as a Service abstracts VM management while scaling cleanly at 150 req/s per instance — beating per-user SaaS pricing at higher user counts.",
    syllabusConcept: "Unit 2 · Service Models (PaaS managed elasticity)",
    sampleTemplateId: "food-delivery",
  },
  {
    id: "DM-1",
    category: "deployment",
    priority: 1,
    conditionSummary: "Shared with partner organisations / consortium = true",
    outcome: "Community Cloud",
    rationale:
      "When multiple institutions (such as ABES, AKTU affiliates, or research labs) share governance, compliance, and costs on dedicated infrastructure, Community Cloud fits best.",
    syllabusConcept: "Unit 2 · Deployment Models (Community Cloud)",
    sampleTemplateId: "aktu-consortium",
  },
  {
    id: "DM-2",
    category: "deployment",
    priority: 2,
    conditionSummary:
      "Data must stay on campus = true AND burst factor (peak ÷ average req/s) >= 2.0",
    outcome: "Hybrid Cloud",
    rationale:
      "Sensitive data remains hosted on campus in a private tier for compliance, while elastic traffic spikes (peak >= 2× average) burst into public cloud compute without buying idle servers.",
    syllabusConcept: "Unit 2 · Deployment Models (Hybrid cloud bursting)",
    sampleTemplateId: "college-erp",
  },
  {
    id: "DM-3",
    category: "deployment",
    priority: 3,
    conditionSummary:
      "Data must stay on campus = true AND burst factor (peak ÷ average req/s) < 2.0",
    outcome: "Private Cloud",
    rationale:
      "Strict campus residency combined with predictable traffic (peak < 2× average) justifies a dedicated private cloud cluster with full physical and logical isolation.",
    syllabusConcept: "Unit 2 · Deployment Models (Private Cloud)",
    sampleTemplateId: "hospital-records",
  },
  {
    id: "DM-4",
    category: "deployment",
    priority: 4,
    conditionSummary:
      "Data on campus = false AND burst factor < 1.3 AND on-premise breaks even in <= 18 months",
    outcome: "Hybrid Cloud",
    rationale:
      "Ultra-steady compute makes owned hardware pay back quickly relative to cloud, while retaining a public cloud tier for disaster recovery and unexpected surges.",
    syllabusConcept: "Unit 3 · Cloud Economics (CapEx vs OpEx break-even)",
    sampleTemplateId: "steady-analytics",
  },
  {
    id: "DM-5",
    category: "deployment",
    priority: 5,
    conditionSummary: "Data must stay on campus = false (default)",
    outcome: "Public Cloud",
    rationale:
      "With no on-campus residency mandate, Public Cloud maximizes rapid elasticity, pay-as-you-go measured service, and zero upfront capital expenditure.",
    syllabusConcept: "Unit 1 · NIST Cloud Characteristics (On-demand & Elasticity)",
    sampleTemplateId: "ecommerce-flash",
  },
];
