import { describe, expect, it } from "vitest";
import { validateRegisterUser } from "../src/modules/users/validators/register-user.validator";

const valid = {
  firstName: "María",
  lastNames: "López Hernández",
  businessName: "Ejemplo, S.A. de C.V.",
  tier: "open",
  email: "maria@example.com",
  applicationName: "Portal de clientes",
  environment: "production",
};

function errorsOf(input: unknown): string[] {
  const result = validateRegisterUser(input);
  return result.ok ? [] : result.errors;
}

describe("validateRegisterUser", () => {
  it("accepts a complete form", () => {
    expect(validateRegisterUser(valid)).toEqual({ ok: true, value: valid });
  });

  it("trims every field and lowercases the email and the environment", () => {
    const result = validateRegisterUser({
      firstName: "  María ",
      lastNames: "\tLópez Hernández\n",
      businessName: "  Ejemplo, S.A. de C.V. ",
      tier: " open ",
      email: "  Maria@Example.COM ",
      applicationName: " Portal de clientes  ",
      environment: " Production ",
    });
    expect(result).toEqual({ ok: true, value: valid });
  });

  it("takes a missing or blank razón social as none", () => {
    for (const businessName of [undefined, "", "   "]) {
      const result = validateRegisterUser({ ...valid, businessName });
      expect(result.ok && result.value.businessName).toBeNull();
    }
  });

  it("accepts both tiers and nothing else", () => {
    expect(validateRegisterUser({ ...valid, tier: "closed" }).ok).toBe(true);
    expect(validateRegisterUser({ ...valid, tier: "open" }).ok).toBe(true);
    for (const tier of ["", "OPEN", "premium", undefined, 1]) {
      expect(errorsOf({ ...valid, tier })).toEqual(["Seleccione un nivel válido: closed u open."]);
    }
  });

  it("reports every missing required field, in the order of the form", () => {
    const expected = [
      "El nombre es obligatorio.",
      "Los apellidos son obligatorios.",
      "Seleccione un nivel válido: closed u open.",
      "El correo electrónico es obligatorio.",
      "El nombre de la aplicación es obligatorio.",
      "El entorno es obligatorio.",
    ];
    expect(errorsOf({})).toEqual(expected);
    expect(errorsOf(null)).toEqual(expected);
    expect(errorsOf("texto")).toEqual(expected);
    expect(
      errorsOf({ firstName: " ", lastNames: 7, tier: null, email: "", applicationName: [] }),
    ).toEqual(expected);
  });

  it("enforces the length caps at the boundary", () => {
    expect(validateRegisterUser({ ...valid, firstName: "a".repeat(100) }).ok).toBe(true);
    expect(errorsOf({ ...valid, firstName: "a".repeat(101) })).toEqual([
      "El nombre no debe exceder 100 caracteres.",
    ]);
    expect(validateRegisterUser({ ...valid, lastNames: "a".repeat(150) }).ok).toBe(true);
    expect(errorsOf({ ...valid, lastNames: "a".repeat(151) })).toEqual([
      "Los apellidos no deben exceder 150 caracteres.",
    ]);
    expect(validateRegisterUser({ ...valid, businessName: "a".repeat(200) }).ok).toBe(true);
    expect(errorsOf({ ...valid, businessName: "a".repeat(201) })).toEqual([
      "La razón social no debe exceder 200 caracteres.",
    ]);
    expect(validateRegisterUser({ ...valid, applicationName: "a".repeat(100) }).ok).toBe(true);
    expect(errorsOf({ ...valid, applicationName: "a".repeat(101) })).toEqual([
      "El nombre de la aplicación no debe exceder 100 caracteres.",
    ]);
    expect(validateRegisterUser({ ...valid, environment: "a".repeat(50) }).ok).toBe(true);
    expect(errorsOf({ ...valid, environment: "a".repeat(51) })).toEqual([
      "El entorno no debe exceder 50 caracteres.",
    ]);
    const domain = "@example.com";
    expect(
      validateRegisterUser({ ...valid, email: "a".repeat(254 - domain.length) + domain }).ok,
    ).toBe(true);
    expect(errorsOf({ ...valid, email: "a".repeat(255 - domain.length) + domain })).toEqual([
      "El correo electrónico no debe exceder 254 caracteres.",
    ]);
  });

  it("measures length after trimming", () => {
    expect(validateRegisterUser({ ...valid, firstName: ` ${"a".repeat(100)} ` }).ok).toBe(true);
  });

  it.each([
    "maria",
    "maria@",
    "@example.com",
    "maria@example",
    "maria@@example.com",
    "maria lopez@example.com",
    "maria@example..com",
    "maria@.com",
    "maria@example.com.",
  ])("rejects the email %s", (email) => {
    expect(errorsOf({ ...valid, email })).toEqual([
      "El correo electrónico no tiene un formato válido.",
    ]);
  });

  it.each(["maria.lopez+pruebas@example.com", "m@sub.example.com.mx", "MARIA@EXAMPLE.COM"])(
    "accepts the email %s",
    (email) => {
      expect(validateRegisterUser({ ...valid, email }).ok).toBe(true);
    },
  );
});
