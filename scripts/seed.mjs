import crypto from "node:crypto";
import pg from "pg";

const { Pool } = pg;

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

async function main() {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    console.error("ERROR: DATABASE_URL is not set.");
    process.exit(1);
  }

  const evaluatorEmail = process.env.EVALUATOR_EMAIL?.trim();
  const evaluatorPassword = process.env.EVALUATOR_PASSWORD?.trim();
  const evaluatorName = process.env.EVALUATOR_NAME?.trim() || "Hackathon Evaluator";

  const isLocal =
    connectionString.includes("localhost") || connectionString.includes("127.0.0.1");
  const pool = new Pool({
    connectionString,
    ssl: isLocal ? undefined : { rejectUnauthorized: true },
  });

  try {
    if (evaluatorEmail && evaluatorPassword) {
      await pool.query(
        `INSERT INTO users (email, name, password_hash, role)
         VALUES (LOWER($1), $2, $3, 'evaluator')
         ON CONFLICT (email) DO UPDATE
           SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash, role = 'evaluator'`,
        [evaluatorEmail, evaluatorName, hashPassword(evaluatorPassword)],
      );
      console.log(`Seeded evaluator account: ${evaluatorEmail}`);
    } else {
      console.log(
        "Skipped evaluator user seed (set EVALUATOR_EMAIL and EVALUATOR_PASSWORD env vars to create one).",
      );
    }

    const baseUrl = process.env.SEED_API_URL?.trim();
    if (baseUrl) {
      const sampleScenarios = [
        {
          name: "ABES College ERP Portal",
          description: "Campus attendance and exam portal with daytime surges and local residency.",
          users: 800,
          trafficCurve: [15, 10, 8, 8, 10, 22, 45, 95, 240, 320, 280, 210, 190, 230, 260, 210, 140, 90, 65, 55, 45, 38, 25, 18],
          storageGb: 600,
          dataOutGb: 450,
          osControlNeeded: false,
          dataMustStayOnCampus: true,
          sharedWithPartnerOrgs: false,
          workloadType: "erp-crm",
          selectedVmSize: "auto",
        },
        {
          name: "CampusBite Food Delivery",
          description: "Startup food-delivery workload with sharp lunch and dinner peaks.",
          users: 1200,
          trafficCurve: [40, 25, 15, 10, 10, 18, 35, 70, 95, 110, 160, 290, 420, 380, 210, 130, 160, 250, 390, 520, 490, 340, 180, 85],
          storageGb: 350,
          dataOutGb: 900,
          osControlNeeded: false,
          dataMustStayOnCampus: false,
          sharedWithPartnerOrgs: false,
          workloadType: "web-api",
          selectedVmSize: "auto",
        },
      ];

      for (const payload of sampleScenarios) {
        const res = await fetch(`${baseUrl.replace(/\/$/, "")}/api/scenarios`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const data = await res.json();
          console.log(`Seeded scenario ${data.id}: ${payload.name}`);
        } else {
          console.warn(`Failed to seed ${payload.name}: HTTP ${res.status}`);
        }
      }
    } else {
      console.log(
        "Tip: set SEED_API_URL=http://localhost:3000 while the app is running to seed sample scenarios via POST /api/scenarios.",
      );
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("db:seed failed:", err);
  process.exit(1);
});
