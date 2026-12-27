import { PHASE_PRODUCTION_BUILD } from "next/constants";

export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD) return;
  const { db } = await import("./lib/db");
  const { cleanExpired } = await import("./features/account/server/cleanup");

  async function sweep() {
    try {
      const counts = await db.$transaction(cleanExpired);
      console.info("Expired records removed", counts);
    } catch {
      console.error("Account cleanup failed. Check the database connection and migrations.");
    }
  }

  void sweep();
  setInterval(sweep, 24 * 60 * 60 * 1000).unref();
}
