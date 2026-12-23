import type { VmSizeKey } from "@/config/cloudwise";

export type WorkloadType = "custom" | "erp-crm" | "web-api" | "legacy-os";
export type VmSelection = "auto" | VmSizeKey;
export type ServiceModel = "IaaS" | "PaaS" | "SaaS";
export type DeploymentModel =
  | "Public Cloud"
  | "Private Cloud"
  | "Hybrid Cloud"
  | "Community Cloud";

export interface WorkloadInput {
  name?: string;
  users: number;
  trafficCurve: number[]; // exactly 24 non-negative hourly values (req/s)
  storageGb: number;
  dataOutGb: number;
  osControlNeeded: boolean;
  dataMustStayOnCampus: boolean;
  /** Optional enrichment flags (default false / "custom" / "auto"). */
  sharedWithPartnerOrgs?: boolean;
  workloadType?: WorkloadType;
  selectedVmSize?: VmSelection;
}

export interface CostOptionBreakdown {
  id: "onDemandIaas" | "reservedIaas" | "paas" | "saas" | "onPremise";
  label: string;
  serviceModel: ServiceModel | "On-Premise";
  subtitle: string;
  computeCost: number;
  storageCost: number;
  transferCost: number;
  totalMonthlyCost: number;
  unitPriceLabel: string;
  effectiveCapacityPerInstance: number | null;
  peakUnits: number | null;
  avgUnits: number | null;
  notes: string;
  amortisedHardwareMonthly?: number;
  powerAndUpkeepMonthly?: number;
  upfrontCapex?: number;
}

export interface VmSizeEvaluation {
  size: VmSizeKey;
  label: string;
  specs: string;
  pricePerHour: number;
  capacityRps: number;
  effectiveCapacityRps: number;
  peakInstances: number;
  elasticInstanceHoursPerDay: number;
  onDemandComputeMonthly: number;
  reservedComputeMonthly: number;
  mixedOptimalReserved: number;
  mixedTotalComputeMonthly: number;
  onDemandTotalMonthly: number;
  overProvisioningWastePct: number;
  isCheapestOnDemand: boolean;
}

export interface HourlySimulationRow {
  hour: number;
  label: string;
  rps: number;
  neededInstances: number;
  activeInstances: number;
  fixedPeakInstances: number;
  bootingInstances: number;
  cpuUtilisationPct: number;
  rawDemandPct: number;
  droppedRps: number;
  scaleEvent: "scale-out" | "scale-in" | "steady";
  scaleDelta: number;
  slaBreach: boolean;
  breachSeverity: "none" | "target" | "overload";
  hourlyCost: number;
  fixedHourlyCost: number;
  /** Pre-warm predictive count (eliminates breach if launched delay hours earlier). */
  preWarmInstances: number;
}

export interface ElasticitySummary {
  vmSize: VmSizeKey;
  vmLabel: string;
  pricePerHour: number;
  capacityRps: number;
  effectiveCapacityRps: number;
  targetUtilisationPct: number;
  minInstances: number;
  scaleUpDelayHours: number;
  peakRps: number;
  peakInstances: number;
  minNeededInstances: number;
  fixedInstanceHoursPerDay: number;
  elasticInstanceHoursPerDay: number;
  wastedInstanceHoursPerDay: number;
  overProvisioningWastePct: number;
  fixedMonthlyComputeCost: number;
  elasticMonthlyComputeCost: number;
  moneySavedByScalingMonthly: number;
  savingsPct: number;
  /** Optional realism metric: extra cost if instances are billed while booting during the delay hour. */
  warmUpBillingDeltaMonthly: number;
  /** Cost difference if using predictive pre-warming to eliminate all scale-up SLA breaches. */
  predictivePreWarmExtraMonthly: number;
  slaBreachHours: number;
  hardOverloadHours: number;
  breachHourIndices: number[];
  maxRawDemandPct: number;
  totalScaleOutEvents: number;
  totalScaleInEvents: number;
  hourly: HourlySimulationRow[];
}

export interface MixedPlanPoint {
  reservedInstances: number;
  reservedMonthlyCompute: number;
  onDemandMonthlyCompute: number;
  totalMonthlyCompute: number;
  totalMonthlyCost: number;
  reservedHoursCoveredPct: number;
  isOptimal: boolean;
}

export interface MixedPlanResult {
  vmSize: VmSizeKey;
  vmLabel: string;
  peakInstances: number;
  optimalReservedInstances: number;
  maxOnDemandPeakInstances: number;
  reservedMonthlyCompute: number;
  onDemandMonthlyCompute: number;
  storageCost: number;
  transferCost: number;
  totalMonthlyCost: number;
  savingsVsOnDemand: number;
  savingsVsFullReserved: number;
  savingsVsOnDemandPct: number;
  breakevenHoursThreshold: number;
  curve: MixedPlanPoint[];
}

export interface BreakEvenPoint {
  month: number;
  onPremise: number;
  onDemandIaas: number;
  reservedIaas: number;
  paas: number;
  mixedPlan: number;
}

export interface BreakEvenResult {
  horizonMonths: number;
  onPremServers: number;
  onPremUpfrontCapex: number;
  onPremMonthlyOpex: number;
  breakEvenMonths: {
    onDemandIaas: number | null;
    reservedIaas: number | null;
    paas: number | null;
    mixedPlan: number | null;
    cheapestCloud: number | null;
  };
  cheapestCloudLabel: string;
  series: BreakEvenPoint[];
}

export interface RecommendationResult {
  serviceModel: ServiceModel;
  serviceModelRuleId: string;
  serviceModelReason: string;
  deploymentModel: DeploymentModel;
  deploymentModelRuleId: string;
  deploymentModelReason: string;
  cheapestCostOptionId: CostOptionBreakdown["id"] | "mixedPlan";
  cheapestCostOptionLabel: string;
  cheapestMonthlyTotal: number;
  warnings: string[];
  insights: string[];
  alternatives: Array<{
    model: string;
    whyNotPrimary: string;
  }>;
}

export interface EstimateResponse {
  parameters: {
    targetUtilisation: number;
    minInstances: number;
    scaleUpDelayHours: number;
    daysPerMonth: number;
    hoursPerMonth: number;
    rollNo: string;
    problemNumber: number;
  };
  workloadSummary: {
    name: string;
    users: number;
    storageGb: number;
    dataOutGb: number;
    osControlNeeded: boolean;
    dataMustStayOnCampus: boolean;
    sharedWithPartnerOrgs: boolean;
    workloadType: WorkloadType;
    selectedVmSize: VmSelection;
    chosenIaasVmSize: VmSizeKey;
    peakRps: number;
    avgRps: number;
    minRps: number;
    burstFactor: number;
    totalDailyRequests: number;
    peakHour: number;
    troughHour: number;
    trafficCurve: number[];
  };
  recommendation: RecommendationResult;
  costComparison: {
    onDemandIaas: CostOptionBreakdown;
    reservedIaas: CostOptionBreakdown;
    paas: CostOptionBreakdown;
    saas: CostOptionBreakdown;
    onPremise: CostOptionBreakdown;
  };
  vmSizeBreakdown: VmSizeEvaluation[];
  elasticity: ElasticitySummary;
  paasElasticity: ElasticitySummary;
  mixedPlan: MixedPlanResult;
  breakEven: BreakEvenResult;
}

export interface SavedScenarioRecord {
  id: string;
  name: string;
  description: string | null;
  workload: WorkloadInput;
  estimate: EstimateResponse;
  ownerId: string | null;
  ownerName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: "user" | "evaluator";
}
