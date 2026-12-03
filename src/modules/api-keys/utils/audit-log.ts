import type { KeyEvent } from "../types/api-key.types";

/**
 * One structured line per key change, for Workers logs. It carries ids, the environment and
 * the version only: never the key, its hash or personal data.
 */
export function logKeyEvent(
  event: KeyEvent,
  fields: {
    applicationId: string;
    environment: string;
    apiKeyId: string;
    version: number;
    adminId: string;
  },
): void {
  console.log(JSON.stringify({ event, ...fields }));
}
