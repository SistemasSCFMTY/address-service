import { describe, expect, it } from "vitest";
import { API_KEY_LENGTH } from "../src/modules/api-keys/constants/api-key";
import {
  generateApiKey,
  hashApiKey,
  isApiKeyFormat,
  isKeyHashFormat,
  randomAlphanumeric,
  timingSafeEqual,
} from "../src/modules/api-keys/utils/key-material";
import {
  generateApplicationHash,
  isApplicationHashFormat,
} from "../src/modules/applications/utils/application-hash";

describe("API key generation", () => {
  it("issues adds_scf plus 24 letters and digits, 32 characters in all", () => {
    expect(API_KEY_LENGTH).toBe(32);
    for (let i = 0; i < 200; i++) {
      const key = generateApiKey();
      expect(key).toHaveLength(32);
      expect(key).toMatch(/^adds_scf[A-Za-z0-9]{24}$/);
      expect(isApiKeyFormat(key)).toBe(true);
    }
  });

  it("does not repeat keys", () => {
    const keys = new Set(Array.from({ length: 500 }, generateApiKey));
    expect(keys.size).toBe(500);
  });

  it("uses all 62 characters, each about as often as the others", () => {
    const sample = randomAlphanumeric(62_000);
    const counts = new Map<string, number>();
    for (const char of sample) counts.set(char, (counts.get(char) ?? 0) + 1);
    expect([...counts.keys()].sort().join("")).toBe(
      "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz",
    );
    // Expected 1,000 each, standard deviation about 31: these bounds are over 6 deviations away.
    for (const [char, count] of counts) {
      expect(count, char).toBeGreaterThan(800);
      expect(count, char).toBeLessThan(1200);
    }
  });
});

describe("isApiKeyFormat", () => {
  const valid = "adds_scf" + "aB3".repeat(8);

  it("accepts the exact shape", () => {
    expect(isApiKeyFormat(valid)).toBe(true);
  });

  it.each([
    ["empty", ""],
    ["too short", valid.slice(0, -1)],
    ["too long", valid + "a"],
    ["wrong prefix", "adds_scg" + "a".repeat(24)],
    ["prefix in capitals", "ADDS_SCF" + "a".repeat(24)],
    ["a symbol in the random part", "adds_scf" + "a".repeat(23) + "-"],
    ["a letter outside A-Z", "adds_scf" + "a".repeat(23) + "ñ"],
    ["leading space", " " + valid],
    ["trailing newline", valid + "\n"],
  ])("rejects %s", (_name, value) => {
    expect(isApiKeyFormat(value)).toBe(false);
  });

  it("rejects values that are not strings", () => {
    expect(isApiKeyFormat(undefined)).toBe(false);
    expect(isApiKeyFormat(null)).toBe(false);
    expect(isApiKeyFormat(12345)).toBe(false);
  });
});

describe("hashApiKey", () => {
  it("matches the known SHA-256 of a fixed input", async () => {
    expect(await hashApiKey("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });

  it("gives the same 64 hex characters every time, and different ones per key", async () => {
    const key = generateApiKey();
    const hash = await hashApiKey(key);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(isKeyHashFormat(hash)).toBe(true);
    expect(await hashApiKey(key)).toBe(hash);
    expect(await hashApiKey(generateApiKey())).not.toBe(hash);
  });
});

describe("timingSafeEqual", () => {
  it("is true only for identical strings", async () => {
    const hash = await hashApiKey("abc");
    expect(timingSafeEqual(hash, hash.slice())).toBe(true);
    expect(timingSafeEqual(hash, "c" + hash.slice(1))).toBe(false);
    expect(timingSafeEqual(hash, hash.slice(0, -1) + "0")).toBe(false);
    expect(timingSafeEqual(hash, hash.slice(0, -1))).toBe(false);
    expect(timingSafeEqual("", "")).toBe(true);
    expect(timingSafeEqual("a", "")).toBe(false);
  });
});

describe("application hash", () => {
  it("is app_ plus 32 lowercase hex characters, different each time", () => {
    const first = generateApplicationHash();
    expect(first).toMatch(/^app_[0-9a-f]{32}$/);
    expect(isApplicationHashFormat(first)).toBe(true);
    expect(generateApplicationHash()).not.toBe(first);
  });

  it("rejects other shapes", () => {
    expect(isApplicationHashFormat("app_" + "A".repeat(32))).toBe(false);
    expect(isApplicationHashFormat("app_" + "a".repeat(31))).toBe(false);
    expect(isApplicationHashFormat("a".repeat(36))).toBe(false);
    expect(isApplicationHashFormat(undefined)).toBe(false);
  });
});
