import { describe, expect, it } from "vitest";
import {
  PASSPHRASE_MAX_LENGTH,
  PASSPHRASE_MIN_LENGTH,
  hashPassword,
  validatePassphrase,
  verifyPassword,
} from "@/server/auth/password";

describe("password hashing (crypto.scrypt + timingSafeEqual)", () => {
  it("validates passphrase length bounds without silent truncation", () => {
    expect(PASSPHRASE_MIN_LENGTH).toBe(10);
    expect(PASSPHRASE_MAX_LENGTH).toBe(256);

    expect(validatePassphrase("").valid).toBe(false);
    expect(validatePassphrase("          ").valid).toBe(false);
    expect(validatePassphrase("short").valid).toBe(false);
    expect(validatePassphrase("a".repeat(9)).valid).toBe(false);
    expect(validatePassphrase("a".repeat(10)).valid).toBe(true);
    expect(validatePassphrase("a".repeat(256)).valid).toBe(true);
    expect(validatePassphrase("a".repeat(257)).valid).toBe(false);
    // 256 4-byte emoji exceeds 1024 UTF-8 bytes? 256*4 = 1024 exact, 255*4+4 = 1024.
    expect(validatePassphrase("🍛".repeat(256)).valid).toBe(true);
  });

  it("produces scrypt$16384$8$1$<saltHex>$<hashHex> format", async () => {
    const hashed = await hashPassword("masala-dosa-passphrase");
    expect(hashed).toMatch(/^scrypt\$16384\$8\$1\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
  });

  it("uses a unique random salt for every hash call", async () => {
    const passphrase = "idli-sambar-secret-phrase";
    const first = await hashPassword(passphrase);
    const second = await hashPassword(passphrase);

    expect(first).not.toBe(second);
    expect(first.split("$")[4]).not.toBe(second.split("$")[4]);
  });

  it("verifies matching ASCII and Unicode passphrases", async () => {
    const ascii = "filter coffee in indiranagar";
    const unicode = "हैदराबादी बिरयानी 🍛 2026";

    const asciiHash = await hashPassword(ascii);
    const unicodeHash = await hashPassword(unicode);

    expect(await verifyPassword(ascii, asciiHash)).toBe(true);
    expect(await verifyPassword(unicode, unicodeHash)).toBe(true);
  });

  it("rejects mismatched, empty, corrupted, truncated, or unknown-prefix hashes safely", async () => {
    const valid = "chole-bhature-valid-phrase";
    const validHash = await hashPassword(valid);
    const parts = validHash.split("$");

    expect(await verifyPassword("chole-bhature-wrong-phrase", validHash)).toBe(false);
    expect(await verifyPassword("", validHash)).toBe(false);
    expect(await verifyPassword(valid, "")).toBe(false);
    expect(await verifyPassword(valid, "not-a-hash")).toBe(false);
    expect(await verifyPassword(valid, `argon2id$${parts.slice(1).join("$")}`)).toBe(false);
    expect(await verifyPassword(valid, `scrypt$16384$8$1$${parts[4]}$${parts[5]?.slice(0, 64)}`)).toBe(false);
    expect(await verifyPassword(valid, `scrypt$16384$8$1$${parts[4]?.slice(0, 16)}$${parts[5]}`)).toBe(false);
    expect(await verifyPassword(valid, `scrypt$16384$8$1$zzzz${parts[4]?.slice(4)}$${parts[5]}`)).toBe(false);
    expect(await verifyPassword(valid, `scrypt$99999999$8$1$${parts[4]}$${parts[5]}`)).toBe(false);
    expect(await verifyPassword(valid, `scrypt$abc$8$1$${parts[4]}$${parts[5]}`)).toBe(false);
    expect(await verifyPassword(valid, `${validHash}$extra`)).toBe(false);

    // Flip one hex character in the derived key
    const lastChar = validHash.at(-1);
    const flipped = lastChar === "0" ? "1" : "0";
    const corruptedHash = `${validHash.slice(0, -1)}${flipped}`;
    expect(await verifyPassword(valid, corruptedHash)).toBe(false);
  });

  it("throws when asked to hash an invalid passphrase", async () => {
    await expect(hashPassword("tiny")).rejects.toThrow(/at least 10 characters/i);
  });
});
