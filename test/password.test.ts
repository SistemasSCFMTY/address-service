import { describe, expect, it } from "vitest";
import { PBKDF2_ITERATIONS } from "../src/modules/admin-users/constants/password";
import { hashPassword, verifyPassword } from "../src/modules/admin-users/services/password.service";

describe("password hashing", () => {
  it("verifies the password it hashed", async () => {
    const encoded = await hashPassword("una contraseña larga");
    expect(await verifyPassword("una contraseña larga", encoded)).toBe(true);
  });

  it("rejects a different password", async () => {
    const encoded = await hashPassword("una contraseña larga");
    expect(await verifyPassword("una contraseña larga.", encoded)).toBe(false);
    expect(await verifyPassword("", encoded)).toBe(false);
  });

  it("stores the algorithm, iteration count, salt and hash in one string", async () => {
    const encoded = await hashPassword("secret");
    const [algorithm, iterations, salt, hash] = encoded.split("$");
    expect(algorithm).toBe("pbkdf2-sha256");
    expect(iterations).toBe("100000");
    expect(PBKDF2_ITERATIONS).toBe(100_000);
    expect(atob(salt!)).toHaveLength(16);
    expect(atob(hash!)).toHaveLength(32);
  });

  it("uses a new salt every time", async () => {
    const [first, second] = await Promise.all([hashPassword("secret"), hashPassword("secret")]);
    expect(first).not.toBe(second);
  });

  it("verifies a hash stored with another iteration count", async () => {
    const encoded = await hashPassword("secret", 1_000);
    expect(encoded.startsWith("pbkdf2-sha256$1000$")).toBe(true);
    expect(await verifyPassword("secret", encoded)).toBe(true);
    expect(await verifyPassword("other", encoded)).toBe(false);
  });

  it("never verifies a value in another format", async () => {
    for (const encoded of [
      "",
      "x",
      "bcrypt$10$abc$def",
      "pbkdf2-sha256$0$AAAA$AAAA",
      "pbkdf2-sha256$1000$$",
    ]) {
      expect(await verifyPassword("secret", encoded), encoded).toBe(false);
    }
  });
});
