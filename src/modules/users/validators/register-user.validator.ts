import {
  environmentError,
  normalizeEnvironment,
} from "../../api-keys/validators/environment.validator";
import { applicationNameError } from "../../applications/validators/application-name.validator";
import type { RegisterUserInput } from "../requests/register-user.request";
import { TIERS } from "../constants/tiers";
import type { Tier } from "../types/user.types";
import type { RegisterUserFieldErrors, ValidationResult } from "../types/validation.types";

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
 * Errors are in Spanish, one per problem, in the order of the form; `fieldErrors` has the same
 * messages keyed by field.
 */
export function validateRegisterUser(input: unknown): ValidationResult<RegisterUserInput> {
  const fields = (typeof input === "object" && input !== null ? input : {}) as Record<
    string,
    unknown
  >;
  const errors: string[] = [];
  const fieldErrors: RegisterUserFieldErrors = {};
  const fail = (field: keyof RegisterUserInput, message: string) => {
    errors.push(message);
    fieldErrors[field] = message;
  };

  const firstName = text(fields.firstName);
  if (firstName === "") fail("firstName", "El nombre es obligatorio.");
  else if (firstName.length > FIRST_NAME_MAX_LENGTH) {
    fail("firstName", `El nombre no debe exceder ${FIRST_NAME_MAX_LENGTH} caracteres.`);
  }

  const lastNames = text(fields.lastNames);
  if (lastNames === "") fail("lastNames", "Los apellidos son obligatorios.");
  else if (lastNames.length > LAST_NAMES_MAX_LENGTH) {
    fail("lastNames", `Los apellidos no deben exceder ${LAST_NAMES_MAX_LENGTH} caracteres.`);
  }

  const businessName = text(fields.businessName);
  if (businessName.length > BUSINESS_NAME_MAX_LENGTH) {
    fail("businessName", `La razón social no debe exceder ${BUSINESS_NAME_MAX_LENGTH} caracteres.`);
  }

  const tier = text(fields.tier);
  if (!(TIERS as readonly string[]).includes(tier)) {
    fail("tier", "Seleccione un nivel válido: closed u open.");
  }

  const email = text(fields.email).toLowerCase();
  if (email === "") fail("email", "El correo electrónico es obligatorio.");
  else if (email.length > EMAIL_MAX_LENGTH) {
    fail("email", `El correo electrónico no debe exceder ${EMAIL_MAX_LENGTH} caracteres.`);
  } else if (!EMAIL_PATTERN.test(email)) {
    fail("email", "El correo electrónico no tiene un formato válido.");
  }

  const applicationName = text(fields.applicationName);
  const nameError = applicationNameError(applicationName);
  if (nameError) fail("applicationName", nameError);

  const environment = normalizeEnvironment(fields.environment);
  const environmentProblem = environmentError(environment);
  if (environmentProblem) fail("environment", environmentProblem);

  if (errors.length > 0) return { ok: false, errors, fieldErrors };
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
