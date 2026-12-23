import { Pool } from "pg";
import crypto from "node:crypto";
import type { AuthUser, EstimateResponse, SavedScenarioRecord, WorkloadInput } from "@/lib/types";

export class DatabaseNotConfiguredError extends Error {
  constructor() {
    super(
      "Database is not configured. Set DATABASE_URL to your Neon or Supabase Postgres connection string.",
    );
    this.name = "DatabaseNotConfiguredError";
  }
}

export interface QueryResult<T = Record<string, unknown>> {
  rows: T[];
  rowCount: number | null;
}

export interface SqlClient {
  query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<QueryResult<T>>;
}

declare global {
  var __cloudwisePgPool: Pool | undefined;
}

let customTestClient: SqlClient | null = null;

/** Used exclusively by automated Vitest tests with PGlite (real WASM Postgres). */
export function setTestSqlClient(client: SqlClient | null): void {
  customTestClient = client;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(customTestClient || process.env.DATABASE_URL?.trim());
}

export function getSqlClient(): SqlClient {
  if (customTestClient) return customTestClient;

  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new DatabaseNotConfiguredError();
  }

  if (!globalThis.__cloudwisePgPool) {
    const isLocal =
      connectionString.includes("localhost") || connectionString.includes("127.0.0.1");
    globalThis.__cloudwisePgPool = new Pool({
      connectionString,
      max: 5,
      idleTimeoutMillis: 15_000,
      connectionTimeoutMillis: 10_000,
      ssl: isLocal ? undefined : { rejectUnauthorized: true },
    });
  }

  return globalThis.__cloudwisePgPool;
}

export function generateScenarioId(): string {
  // URL-safe short ID like "cw-8f3a1c2d"
  return `cw-${crypto.randomBytes(4).toString("hex")}`;
}

interface ScenarioDbRow {
  id: string;
  name: string;
  description: string | null;
  workload_json: WorkloadInput;
  estimate_json: EstimateResponse;
  owner_id: string | null;
  owner_name: string | null;
  created_at: string | Date;
  updated_at: string | Date;
}

function mapScenarioRow(row: ScenarioDbRow): SavedScenarioRecord {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    workload: row.workload_json,
    estimate: row.estimate_json,
    ownerId: row.owner_id,
    ownerName: row.owner_name,
    createdAt:
      row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    updatedAt:
      row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at),
  };
}

export async function listScenarios(search?: string, limit = 50): Promise<SavedScenarioRecord[]> {
  const sql = getSqlClient();
  const safeLimit = Math.min(Math.max(1, limit), 100);

  if (search && search.trim().length > 0) {
    const like = `%${search.trim()}%`;
    const res = await sql.query<ScenarioDbRow>(
      `SELECT id, name, description, workload_json, estimate_json, owner_id, owner_name, created_at, updated_at
       FROM scenarios
       WHERE name ILIKE $1 OR COALESCE(description, '') ILIKE $1 OR id ILIKE $1
       ORDER BY created_at DESC
       LIMIT $2`,
      [like, safeLimit],
    );
    return res.rows.map(mapScenarioRow);
  }

  const res = await sql.query<ScenarioDbRow>(
    `SELECT id, name, description, workload_json, estimate_json, owner_id, owner_name, created_at, updated_at
     FROM scenarios
     ORDER BY created_at DESC
     LIMIT $1`,
    [safeLimit],
  );
  return res.rows.map(mapScenarioRow);
}

export async function getScenarioById(id: string): Promise<SavedScenarioRecord | null> {
  const sql = getSqlClient();
  const res = await sql.query<ScenarioDbRow>(
    `SELECT id, name, description, workload_json, estimate_json, owner_id, owner_name, created_at, updated_at
     FROM scenarios
     WHERE id = $1`,
    [id],
  );
  return res.rows.length > 0 ? mapScenarioRow(res.rows[0]) : null;
}

export async function createScenario(params: {
  id?: string;
  name: string;
  description?: string | null;
  workload: WorkloadInput;
  estimate: EstimateResponse;
  owner?: AuthUser | null;
}): Promise<SavedScenarioRecord> {
  const sql = getSqlClient();
  const id = params.id ?? generateScenarioId();
  const res = await sql.query<ScenarioDbRow>(
    `INSERT INTO scenarios (id, name, description, workload_json, estimate_json, owner_id, owner_name)
     VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6, $7)
     RETURNING id, name, description, workload_json, estimate_json, owner_id, owner_name, created_at, updated_at`,
    [
      id,
      params.name,
      params.description ?? null,
      JSON.stringify(params.workload),
      JSON.stringify(params.estimate),
      params.owner?.id ?? null,
      params.owner?.name ?? "Guest",
    ],
  );
  return mapScenarioRow(res.rows[0]);
}

export async function deleteScenarioById(id: string): Promise<boolean> {
  const sql = getSqlClient();
  const res = await sql.query(`DELETE FROM scenarios WHERE id = $1`, [id]);
  return (res.rowCount ?? 0) > 0;
}

interface UserDbRow {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  role: "user" | "evaluator";
}

export async function findUserByEmail(email: string): Promise<UserDbRow | null> {
  const sql = getSqlClient();
  const res = await sql.query<UserDbRow>(
    `SELECT id, email, name, password_hash, role FROM users WHERE LOWER(email) = LOWER($1)`,
    [email],
  );
  return res.rows[0] ?? null;
}

export async function createUser(params: {
  email: string;
  name: string;
  passwordHash: string;
  role?: "user" | "evaluator";
}): Promise<AuthUser> {
  const sql = getSqlClient();
  const res = await sql.query<UserDbRow>(
    `INSERT INTO users (email, name, password_hash, role)
     VALUES (LOWER($1), $2, $3, $4)
     RETURNING id, email, name, role`,
    [params.email, params.name, params.passwordHash, params.role ?? "user"],
  );
  const row = res.rows[0];
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
  };
}
