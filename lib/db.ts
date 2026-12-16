import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
const scope = globalThis as typeof globalThis & { teamTreeDb?: PrismaClient };
export const db =
  scope.teamTreeDb ??
  new PrismaClient({
    adapter: new PrismaPg({
      connectionString: process.env.DATABASE_URL,
      connectionTimeoutMillis: 3000,
    }),
  });
if (process.env.NODE_ENV !== "production") scope.teamTreeDb = db;
export const databaseConfigured = () => Boolean(process.env.DATABASE_URL);
