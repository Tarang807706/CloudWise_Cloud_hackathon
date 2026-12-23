import type { WorkloadInput } from "@/lib/types";

export interface WorkloadTemplate {
  id: string;
  label: string;
  category: string;
  tagline: string;
  workload: WorkloadInput;
}

export const WORKLOAD_TEMPLATES: WorkloadTemplate[] = [
  {
    id: "college-erp",
    label: "College ERP",
    category: "ABES Campus",
    tagline: "Morning attendance & exam-portal surges, campus data residency",
    workload: {
      name: "ABES College ERP Portal",
      users: 800,
      trafficCurve: [
        15, 10, 8, 8, 10, 22, 45, 95, 240, 320, 280, 210, 190, 230, 260, 210,
        140, 90, 65, 55, 45, 38, 25, 18,
      ],
      storageGb: 600,
      dataOutGb: 450,
      osControlNeeded: false,
      dataMustStayOnCampus: true,
      sharedWithPartnerOrgs: false,
      workloadType: "erp-crm",
      selectedVmSize: "auto",
    },
  },
  {
    id: "food-delivery",
    label: "Food Delivery",
    category: "Incubation Startup",
    tagline: "Sharp lunch (12–14h) and dinner (19–22h) peaks with quiet nights",
    workload: {
      name: "CampusBite Food Delivery",
      users: 1200,
      trafficCurve: [
        40, 25, 15, 10, 10, 18, 35, 70, 95, 110, 160, 290, 420, 380, 210, 130,
        160, 250, 390, 520, 490, 340, 180, 85,
      ],
      storageGb: 350,
      dataOutGb: 900,
      osControlNeeded: false,
      dataMustStayOnCampus: false,
      sharedWithPartnerOrgs: false,
      workloadType: "web-api",
      selectedVmSize: "auto",
    },
  },
  {
    id: "ecommerce-flash",
    label: "Flash Sale E-Commerce",
    category: "High Elasticity",
    tagline: "Massive midday drop testing scale-up delay & SLA breaches",
    workload: {
      name: "FestMerch Flash Sale",
      users: 2500,
      trafficCurve: [
        30, 22, 18, 15, 18, 30, 55, 85, 120, 180, 260, 640, 780, 520, 290, 210,
        180, 220, 310, 410, 350, 210, 110, 55,
      ],
      storageGb: 500,
      dataOutGb: 1500,
      osControlNeeded: false,
      dataMustStayOnCampus: false,
      sharedWithPartnerOrgs: false,
      workloadType: "web-api",
      selectedVmSize: "auto",
    },
  },
  {
    id: "hospital-records",
    label: "Hospital Records",
    category: "Private Cloud",
    tagline: "24×7 steady clinical records requiring strict on-campus residency",
    workload: {
      name: "CityCare Clinical Records",
      users: 450,
      trafficCurve: [
        140, 135, 130, 125, 130, 145, 165, 190, 210, 220, 225, 215, 200, 210,
        215, 205, 195, 180, 175, 165, 160, 155, 150, 145,
      ],
      storageGb: 2000,
      dataOutGb: 280,
      osControlNeeded: true,
      dataMustStayOnCampus: true,
      sharedWithPartnerOrgs: false,
      workloadType: "legacy-os",
      selectedVmSize: "auto",
    },
  },
  {
    id: "startup-saas-mvp",
    label: "Startup SaaS MVP",
    category: "Early Stage",
    tagline: "Small 15-person team with low steady traffic — SaaS wins on TCO",
    workload: {
      name: "SeedTrack Startup Workspace",
      users: 15,
      trafficCurve: [
        5, 4, 3, 3, 4, 8, 12, 20, 35, 45, 50, 48, 40, 46, 52, 48, 38, 28, 20,
        14, 10, 8, 6, 5,
      ],
      storageGb: 60,
      dataOutGb: 40,
      osControlNeeded: false,
      dataMustStayOnCampus: false,
      sharedWithPartnerOrgs: false,
      workloadType: "custom",
      selectedVmSize: "auto",
    },
  },
  {
    id: "aktu-consortium",
    label: "AKTU Consortium",
    category: "Community Cloud",
    tagline: "Shared exam & research portal across partner engineering colleges",
    workload: {
      name: "AKTU Partner Research Hub",
      users: 1500,
      trafficCurve: [
        45, 40, 35, 35, 40, 55, 85, 140, 240, 310, 340, 300, 260, 290, 330, 310,
        240, 180, 150, 130, 110, 90, 65, 50,
      ],
      storageGb: 1200,
      dataOutGb: 700,
      osControlNeeded: false,
      dataMustStayOnCampus: true,
      sharedWithPartnerOrgs: true,
      workloadType: "web-api",
      selectedVmSize: "auto",
    },
  },
  {
    id: "legacy-lab-vm",
    label: "Custom Kernel Lab",
    category: "IaaS",
    tagline: "Needs root OS access & custom GPU/network kernel drivers",
    workload: {
      name: "ABES Systems & Docker Lab",
      users: 240,
      trafficCurve: [
        20, 15, 15, 15, 15, 25, 40, 80, 175, 230, 250, 240, 180, 210, 260, 270,
        220, 140, 100, 90, 85, 65, 40, 25,
      ],
      storageGb: 800,
      dataOutGb: 320,
      osControlNeeded: true,
      dataMustStayOnCampus: false,
      sharedWithPartnerOrgs: false,
      workloadType: "legacy-os",
      selectedVmSize: "auto",
    },
  },
  {
    id: "steady-analytics",
    label: "24×7 Telemetry API",
    category: "Break-Even Study",
    tagline: "High flat 24×7 load where on-premise beats cloud quickly",
    workload: {
      name: "SmartCampus IoT Telemetry",
      users: 600,
      trafficCurve: [
        520, 515, 510, 510, 515, 520, 535, 545, 555, 560, 555, 550, 545, 550,
        555, 560, 550, 545, 540, 535, 530, 525, 522, 520,
      ],
      storageGb: 1500,
      dataOutGb: 600,
      osControlNeeded: true,
      dataMustStayOnCampus: false,
      sharedWithPartnerOrgs: false,
      workloadType: "custom",
      selectedVmSize: "auto",
    },
  },
];

export const DEFAULT_TEMPLATE = WORKLOAD_TEMPLATES[1]; // Food Delivery shows elasticity & SLA breaches immediately!

export function getTemplateById(id: string): WorkloadTemplate | undefined {
  return WORKLOAD_TEMPLATES.find((t) => t.id === id);
}
