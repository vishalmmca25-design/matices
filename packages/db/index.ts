import "dotenv/config";
const DATABASE_URL="postgresql://postgres:admin123@localhost:5432/matices?schema=public"
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client";

const connectionString = DATABASE_URL;

if (!connectionString) {
    throw new Error("DATABASE_URL is not loaded");
}

const adapter = new PrismaPg({
    connectionString,
});

export const prisma = new PrismaClient({ adapter });