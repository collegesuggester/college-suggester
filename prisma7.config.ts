// Prisma CLI configuration (Prisma 7: connection settings live here, not in schema.prisma).
import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Read directly (not env()) so `prisma generate` and builds work without a database.
    url: process.env["DATABASE_URL"],
    // Optional scratch database for the CI schema-drift check (`prisma migrate diff
    // --from-migrations`). Locally `migrate dev` creates its own temporary one.
    shadowDatabaseUrl: process.env["SHADOW_DATABASE_URL"],
  },
});
