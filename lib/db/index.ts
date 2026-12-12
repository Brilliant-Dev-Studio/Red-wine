import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

// One pool per server process. In dev, Next.js re-evaluates modules on every
// edit, so keep the pool on globalThis to avoid opening a new one each time.
const globalForDb = globalThis as unknown as { pgPool?: Pool };

const pool =
  globalForDb.pgPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL, // Neon pooled connection
    // Pages run several queries side by side (the home page ~10); 5 made them queue.
    max: 10,
    // Opening a connection to the database (TLS) costs far more than a query, so keep
    // idle ones for a while instead of the 10s default.
    idleTimeoutMillis: 5 * 60_000,
    keepAlive: true,
  });

if (process.env.NODE_ENV !== "production") globalForDb.pgPool = pool;

export const db = drizzle(pool, { schema });
