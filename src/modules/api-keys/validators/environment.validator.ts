import { ENVIRONMENT_MAX_LENGTH } from "../constants/environment";

/**
 * An environment is free text, stored trimmed and in lowercase, so that "Staging" and
 * "staging" are the same one. Anything that is not a string counts as empty.
 */
export function normalizeEnvironment(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

/** Returns the Spanish error for an environment that is already normalized, or null. */
export function environmentError(environment: string): string | null {
  if (environment === "") return "El entorno es obligatorio.";
  if (environment.length > ENVIRONMENT_MAX_LENGTH) {
    return `El entorno no debe exceder ${ENVIRONMENT_MAX_LENGTH} caracteres.`;
  }
  return null;
}
