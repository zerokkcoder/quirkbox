import { PrismaClient } from "@prisma/client";

const state = globalThis as typeof globalThis & { appDb?: PrismaClient };
export const db = state.appDb ??= new PrismaClient();
