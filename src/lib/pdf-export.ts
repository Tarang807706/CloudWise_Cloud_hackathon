"use client";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { EstimateResponse } from "@/lib/types";

function pdfInr(amount: number): string {
  // jsPDF standard Helvetica font lacks the ₹ glyph, so use "INR " for clean vector text.
  return `INR ${Math.round(amount).toLocaleString("en-IN")}`;
}

/**
 * Bonus Feature #3: Client-side vector PDF export of a CloudWise scenario report.
 * Stateless — generated completely in the browser with zero server disk/storage usage.
 */
export function exportScenarioPdf(estimate: EstimateResponse, shareUrl?: string): void {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const { workloadSummary, recommendation, costComparison, elasticity, mixedPlan, breakEven, parameters } = estimate;

  // Header band
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 34, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("CloudWise Scenario Report", 14, 15);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `ABES Cloud Hackathon 2026 · Problem 2 · Roll No: ${parameters.rollNo}`,
    14,
    22,
  );
  doc.text(`Workload: ${workloadSummary.name} · Generated: ${new Date().toLocaleString("en-IN")}`, 14, 28);

  let y = 42;

  // Recommendation Summary Box
  doc.setFillColor(239, 246, 255);
  doc.setDrawColor(191, 219, 254);
  doc.roundedRect(14, y, 182, 32, 2, 2, "FD");
  doc.setTextColor(30, 64, 175);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(
    `Recommended: ${recommendation.serviceModel} (${recommendation.serviceModelRuleId})  +  ${recommendation.deploymentModel} (${recommendation.deploymentModelRuleId})`,
    18,
    y + 8,
  );
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  const serviceLines = doc.splitTextToSize(`Service: ${recommendation.serviceModelReason}`, 174);
  doc.text(serviceLines.slice(0, 2), 18, y + 14);
  const deployLines = doc.splitTextToSize(`Deployment: ${recommendation.deploymentModelReason}`, 174);
  doc.text(deployLines.slice(0, 2), 18, y + 23);
  y += 38;

  // System Parameters & Workload Summary
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text("1. Workload Profile & System Parameters", 14, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    theme: "grid",
    styles: { fontSize: 8.5, cellPadding: 2.2 },
    headStyles: { fillColor: [30, 64, 175] },
    head: [["Metric", "Value", "Parameter / Policy", "Value"]],
    body: [
      ["Users", String(workloadSummary.users), "Target Utilisation", `${Math.round(parameters.targetUtilisation * 100)}%`],
      ["Peak / Avg req/s", `${workloadSummary.peakRps} / ${workloadSummary.avgRps}`, "Minimum Instances", `${parameters.minInstances}`],
      ["Burst Factor", `${workloadSummary.burstFactor.toFixed(2)}x`, "Scale-Up Delay", `${parameters.scaleUpDelayHours} hour(s)`],
      ["Storage / Egress", `${workloadSummary.storageGb} GB / ${workloadSummary.dataOutGb} GB`, "OS-Level Control", workloadSummary.osControlNeeded ? "Yes" : "No"],
      ["Chosen IaaS Size", workloadSummary.chosenIaasVmSize.toUpperCase(), "Data On Campus", workloadSummary.dataMustStayOnCampus ? "Yes" : "No"],
    ],
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 8;

  // Monthly Cost Comparison
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("2. Monthly Cost Comparison (30-day ABES Cloud Rate Card)", 14, y);
  y += 3;

  const costRows = [
    costComparison.onDemandIaas,
    costComparison.reservedIaas,
    costComparison.paas,
    costComparison.saas,
    costComparison.onPremise,
  ].map((opt) => [
    opt.label,
    pdfInr(opt.computeCost),
    pdfInr(opt.storageCost),
    pdfInr(opt.transferCost),
    pdfInr(opt.totalMonthlyCost),
  ]);
  costRows.push([
    `Mixed IaaS (${mixedPlan.optimalReservedInstances}R + On-Demand)`,
    pdfInr(mixedPlan.reservedMonthlyCompute + mixedPlan.onDemandMonthlyCompute),
    pdfInr(mixedPlan.storageCost),
    pdfInr(mixedPlan.transferCost),
    pdfInr(mixedPlan.totalMonthlyCost),
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    theme: "striped",
    styles: { fontSize: 8.5, cellPadding: 2.3 },
    headStyles: { fillColor: [15, 23, 42] },
    head: [["Option", "Compute", "Storage", "Data Transfer", "Total / Month"]],
    body: costRows,
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 8;

  // Elasticity & Break-Even KPIs
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("3. Elasticity, Mixed Plan & Break-Even Summary", 14, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    theme: "grid",
    styles: { fontSize: 8.5, cellPadding: 2.2 },
    headStyles: { fillColor: [5, 150, 105] },
    head: [["Indicator", "Result", "Indicator", "Result"]],
    body: [
      ["Over-Provisioning Waste", `${elasticity.overProvisioningWastePct}%`, "SLA Breach Hours", `${elasticity.slaBreachHours} hr(s)`],
      ["Money Saved by Scaling", pdfInr(elasticity.moneySavedByScalingMonthly) + "/mo", "Hard Overload (>100%)", `${elasticity.hardOverloadHours} hr(s)`],
      ["Optimal Mixed Split", `${mixedPlan.optimalReservedInstances} Reserved + up to ${mixedPlan.maxOnDemandPeakInstances} OD`, "Scale-Out / Scale-In", `${elasticity.totalScaleOutEvents} / ${elasticity.totalScaleInEvents}`],
      ["Mixed Plan Savings vs OD", pdfInr(mixedPlan.savingsVsOnDemand) + "/mo", "On-Prem CapEx Upfront", pdfInr(breakEven.onPremUpfrontCapex)],
      ["Break-Even vs Cheapest", breakEven.breakEvenMonths.cheapestCloud ? `Month ${breakEven.breakEvenMonths.cheapestCloud}` : `Never in ${breakEven.horizonMonths} mo`, "Pre-Warm Extra Cost", pdfInr(elasticity.predictivePreWarmExtraMonthly) + "/mo"],
    ],
  });

  // Page 2: 24-hour Simulation Log
  doc.addPage();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text("4. 24-Hour Auto-Scaling Simulation Log", 14, 16);

  autoTable(doc, {
    startY: 20,
    margin: { left: 14, right: 14 },
    theme: "striped",
    styles: { fontSize: 7.5, cellPadding: 1.7 },
    headStyles: { fillColor: [15, 23, 42] },
    head: [["Hour", "Traffic (req/s)", "Needed", "Active", "Fixed Peak", "Demand %", "Event", "SLA Status", "Cost/hr"]],
    body: elasticity.hourly.map((row) => [
      row.label,
      String(row.rps),
      String(row.neededInstances),
      String(row.activeInstances),
      String(row.fixedPeakInstances),
      `${row.rawDemandPct.toFixed(0)}%`,
      row.scaleEvent === "steady" ? "Steady" : `${row.scaleEvent} (${row.scaleDelta > 0 ? "+" : ""}${row.scaleDelta})`,
      row.breachSeverity === "none" ? "OK" : row.breachSeverity === "overload" ? "OVERLOAD" : "BREACH",
      pdfInr(row.hourlyCost),
    ]),
  });

  if (shareUrl) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const footerY = (doc as any).lastAutoTable.finalY + 8;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`Shareable Scenario URL: ${shareUrl}`, 14, Math.min(285, footerY));
  }

  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    "Simulated costs using the fictional ABES Cloud rate card — no real cloud charges occur.",
    14,
    290,
  );

  const safeFile = workloadSummary.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "cloudwise-report";
  doc.save(`${safeFile}-cloudwise-report.pdf`);
}
