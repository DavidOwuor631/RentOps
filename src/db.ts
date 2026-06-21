import { PrismaClient } from "@prisma/client";

// Global Prisma Client instance
export const db = new PrismaClient();
