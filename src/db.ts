import { PrismaClient } from "@prisma/client";
const gl = globalThis as any;
export const db: PrismaClient = (gl.marketDB ??= new PrismaClient(
  process.env.DASTAVARD_TEST_DB === "yes"
    ? { datasourceUrl: "file:./demo-test.db" }
    : undefined,
));
