import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema/index.js";
import { activeDatabaseUrl } from "../config/env.config.js";

export const createDatabase = (connectionString: string) => {
  const pool = new Pool({ connectionString });

  return {
    db: drizzle(pool, { schema }),
    pool,
  };
};

const applicationDatabase = createDatabase(activeDatabaseUrl);

export const db = applicationDatabase.db;
export const databasePool = applicationDatabase.pool;
