import "server-only"; // build fails if database code is ever imported into browser code

import type { PrismaClient } from "@/generated/prisma/client";

import { createPrismaClient } from "./client";

/**
 * One shared Prisma client (one connection pool) per server process.
 * In development it is kept on globalThis so hot reloads don't open new pools.
 */
const globalForDb = globalThis as unknown as { db?: PrismaClient };

export const db = globalForDb.db ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForDb.db = db;
}
