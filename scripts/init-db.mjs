import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const { Pool } = pg;

async function main() {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    console.error("ERROR: DATABASE_URL is not set. Export it or run with .env.local loaded.");
    process.exit(1);
  }

  const schemaPath = path.join(process.cwd(), "db", "schema.sql");
  const sql = fs.readFileSync(schemaPath, "utf8");
  const isLocal =
    connectionString.includes("localhost") || connectionString.includes("127.0.0.1");

  const pool = new Pool({
    connectionString,
    ssl: isLocal ? undefined : { rejectUnauthorized: true },
  });

  try {
    await pool.query(sql);
    console.log("Database schema initialized successfully.");
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("db:init failed:", err);
  process.exit(1);
});
