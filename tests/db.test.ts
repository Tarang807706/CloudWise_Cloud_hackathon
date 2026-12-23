import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  createScenario,
  createUser,
  deleteScenarioById,
  findUserByEmail,
  getScenarioById,
  listScenarios,
  setTestSqlClient,
} from "@/lib/db";
import {
  createSessionToken,
  hashPassword,
  verifyPassword,
  verifySessionToken,
} from "@/lib/auth";
import { runCloudWiseEstimate } from "@/lib/engine";
import { getTemplateById } from "@/lib/templates";

let pglite: PGlite;

beforeAll(async () => {
  process.env.SESSION_SECRET = "test-session-secret-0123456789abcdef";
  pglite = new PGlite();
  const schema = fs.readFileSync(path.join(process.cwd(), "db", "schema.sql"), "utf8");
  await pglite.exec(schema);
  setTestSqlClient({
    async query<T = Record<string, unknown>>(text: string, params?: unknown[]) {
      const res = await pglite.query<T>(text, params);
      return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
    },
  });
});

afterAll(async () => {
  setTestSqlClient(null);
  await pglite.close();
});

describe("PostgreSQL Persistence Layer (verified on PGlite)", () => {
  it("hashes passwords securely and rejects invalid session tokens", () => {
    const hash = hashPassword("StrongPass!123");
    expect(verifyPassword("StrongPass!123", hash)).toBe(true);
    expect(verifyPassword("WrongPass", hash)).toBe(false);

    const token = createSessionToken({
      id: "user-1",
      email: "evaluator@abes.ac.in",
      name: "Evaluator",
      role: "evaluator",
    });
    const decoded = verifySessionToken(token);
    expect(decoded?.email).toBe("evaluator@abes.ac.in");
    expect(decoded?.role).toBe("evaluator");

    // Tampered token must fail verification
    expect(verifySessionToken(`${token}tamper`)).toBeNull();
  });

  it("creates users, persists scenarios, searches, and deletes cleanly", async () => {
    const user = await createUser({
      email: "Eval@ABES.ac.in",
      name: "Faculty Evaluator",
      passwordHash: hashPassword("demo-pass-123"),
      role: "evaluator",
    });
    expect(user.email).toBe("eval@abes.ac.in");

    const foundUser = await findUserByEmail("EVAL@abes.ac.in");
    expect(foundUser?.id).toBe(user.id);

    const workload = getTemplateById("college-erp")!.workload;
    const estimate = runCloudWiseEstimate(workload);
    const saved = await createScenario({
      name: "ABES ERP Baseline",
      description: "Saved during integration test",
      workload,
      estimate,
      owner: user,
    });

    expect(saved.id).toMatch(/^cw-[a-f0-9]{8}$/);
    const fetched = await getScenarioById(saved.id);
    expect(fetched?.name).toBe("ABES ERP Baseline");
    expect(fetched?.estimate.recommendation.serviceModel).toBe("SaaS");

    const searchHits = await listScenarios("ERP", 10);
    expect(searchHits).toHaveLength(1);

    const deleted = await deleteScenarioById(saved.id);
    expect(deleted).toBe(true);
    expect(await getScenarioById(saved.id)).toBeNull();
  });
});
