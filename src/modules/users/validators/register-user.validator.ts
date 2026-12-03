import {
  environmentError,
  normalizeEnvironment,
} from "../../api-keys/validators/environment.validator";
import { applicationNameError } from "../../applications/validators/application-name.validator";
import type { RegisterUserInput } from "../requests/register-user.request";
import { TIERS } from "../constants/tiers";
import type { Tier } from "../types/user.types";
import type { ValidationResult } from "../types/validation.types";

export const FIRST_NAME_MAX_LENGTH = 100;
export const LAST_NAMES_MAX_LENGTH = 150;
export const BUSINESS_NAME_MAX_LENGTH = 200;
/** The longest address the mail standards allow. */
export const EMAIL_MAX_LENGTH = 254;

// One @, something on both sides, a dot in the domain, no spaces. Deliverability is not checked.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

/** Form values arrive as strings; anything else counts as empty. */
function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Validates the registration form. Field names: `firstName` (nombre), `lastNames` (apellidos),
 * `businessName` (razón social, optional), `tier`, `email`, `applicationName`, `environment`
 * (entorno of the first key).
 * Errors are in Spanish, one per problem, in the order of the form.
 */
export function validateRegisterUser(input: unknown): ValidationResult<RegisterUserInput> {
  const fields = (typeof input === "object" && input !== null ? input : {}) as Record<
    string,
    unknown
  >;
  const errors: string[] = [];

  const firstName = text(fields.firstName);
  if (firstName === "") errors.push("El nombre es obligatorio.");
  else if (firstName.length > FIRST_NAME_MAX_LENGTH) {
    errors.push(`El nombre no debe exceder ${FIRST_NAME_MAX_LENGTH} caracteres.`);
  }

  const lastNames = text(fields.lastNames);
  if (lastNames === "") errors.push("Los apellidos son obligatorios.");
  else if (lastNames.length > LAST_NAMES_MAX_LENGTH) {
    errors.push(`Los apellidos no deben exceder ${LAST_NAMES_MAX_LENGTH} caracteres.`);
  }

  const businessName = text(fields.businessName);
  if (businessName.length > BUSINESS_NAME_MAX_LENGTH) {
    errors.push(`La razón social no debe exceder ${BUSINESS_NAME_MAX_LENGTH} caracteres.`);
  }

  const tier = text(fields.tier);
  if (!(TIERS as readonly string[]).includes(tier)) {
    errors.push("Seleccione un nivel válido: closed u open.");
  }

  const email = text(fields.email).toLowerCase();
  if (email === "") errors.push("El correo electrónico es obligatorio.");
  else if (email.length > EMAIL_MAX_LENGTH) {
    errors.push(`El correo electrónico no debe exceder ${EMAIL_MAX_LENGTH} caracteres.`);
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.push("El correo electrónico no tiene un formato válido.");
  }

  const applicationName = text(fields.applicationName);
  const nameError = applicationNameError(applicationName);
  if (nameError) errors.push(nameError);

  const environment = normalizeEnvironment(fields.environment);
  const environmentProblem = environmentError(environment);
  if (environmentProblem) errors.push(environmentProblem);

  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      firstName,
      lastNames,
      businessName: businessName === "" ? null : businessName,
      tier: tier as Tier,
      email,
      applicationName,
      environment,
    },
  };
}
