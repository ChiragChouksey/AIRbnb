import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

/**
 * Neon PostgreSQL via postgres.js.
 *
 * - Use the POOLED connection string (…-pooler…neon.tech) in production —
 *   postgres.js requires `prepare: false` behind PgBouncer/poolers.
 * - The client is lazy: importing this module never connects. Queries only
 *   run inside API routes / server actions when DATABASE_URL is set.
 */

const connectionString = process.env.DATABASE_URL;

export const dbEnabled = Boolean(connectionString);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let _client: any = null;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let _db: any = null;

export function getDb() {
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured — database features are disabled.");
  }
  if (!_db) {
    _client = postgres(connectionString, {
      prepare: false,
      max: 1, // serverless: one connection per function instance
      idle_timeout: 20,
      connect_timeout: 10,
    });
    _db = drizzle(_client, { schema });
  }
  return _db as ReturnType<typeof drizzle<typeof schema>>;
}
