import { db } from "./db.ts";

export async function recordFailure(kind: "signature" | "callback" | "embed") {
  const hour = new Date();
  hour.setUTCMinutes(0, 0, 0);
  try {
    await db.$executeRaw`
      INSERT INTO ServiceFailure (hour, kind) VALUES (${hour}, ${kind})
      ON DUPLICATE KEY UPDATE count = count + 1`;
  } catch {
    console.error("Could not record service failure", kind);
  }
}
