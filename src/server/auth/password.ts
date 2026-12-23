import {
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
  type ScryptOptions,
} from "node:crypto";

export const PASSPHRASE_MIN_LENGTH = 10;
export const PASSPHRASE_MAX_LENGTH = 256;

const PASSPHRASE_MAX_UTF8_BYTES = 1024;
const SCRYPT_PREFIX = "scrypt";
const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_SALT_BYTES = 16;
const SCRYPT_KEY_BYTES = 64;
const SCRYPT_MAXMEM = 64 * 1024 * 1024; // 64 MiB safe ceiling for N=16384, r=8, p=1

const HEX_SALT_REGEX = /^[0-9a-f]{32}$/i;
const HEX_HASH_REGEX = /^[0-9a-f]{128}$/i;
const POSITIVE_INT_REGEX = /^[1-9]\d*$/;

export interface PassphraseValidationResult {
  valid: boolean;
  error?: string;
}

function deriveScryptKey(
  passphrase: string,
  salt: Buffer,
  keyLength: number,
  options: ScryptOptions,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(passphrase, salt, keyLength, options, (err, derivedKey) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(derivedKey);
    });
  });
}

export function validatePassphrase(plain: string): PassphraseValidationResult {
  if (typeof plain !== "string") {
    return { valid: false, error: "Passphrase must be a string." };
  }

  if (plain.trim().length === 0) {
    return { valid: false, error: "Passphrase cannot be empty." };
  }

  const charLength = Array.from(plain).length;
  if (charLength < PASSPHRASE_MIN_LENGTH) {
    return {
      valid: false,
      error: `Passphrase must be at least ${PASSPHRASE_MIN_LENGTH} characters long.`,
    };
  }

  if (charLength > PASSPHRASE_MAX_LENGTH) {
    return {
      valid: false,
      error: `Passphrase must be at most ${PASSPHRASE_MAX_LENGTH} characters long.`,
    };
  }

  if (Buffer.byteLength(plain, "utf8") > PASSPHRASE_MAX_UTF8_BYTES) {
    return {
      valid: false,
      error: `Passphrase exceeds the maximum allowed byte length (${PASSPHRASE_MAX_UTF8_BYTES} bytes).`,
    };
  }

  return { valid: true };
}

export async function hashPassword(plain: string): Promise<string> {
  const validation = validatePassphrase(plain);
  if (!validation.valid) {
    throw new Error(validation.error ?? "Invalid passphrase.");
  }

  const salt = randomBytes(SCRYPT_SALT_BYTES);
  const derivedKey = await deriveScryptKey(plain, salt, SCRYPT_KEY_BYTES, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
    maxmem: SCRYPT_MAXMEM,
  });

  return `${SCRYPT_PREFIX}$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString("hex")}$${derivedKey.toString("hex")}`;
}

export async function verifyPassword(
  plain: string,
  storedHash: string,
): Promise<boolean> {
  if (typeof plain !== "string" || typeof storedHash !== "string") {
    return false;
  }

  if (
    plain.length === 0 ||
    Buffer.byteLength(plain, "utf8") > PASSPHRASE_MAX_UTF8_BYTES
  ) {
    return false;
  }

  const parts = storedHash.split("$");
  if (parts.length !== 6) {
    return false;
  }

  const [prefix, nRaw, rRaw, pRaw, saltHex, hashHex] = parts;
  if (
    prefix !== SCRYPT_PREFIX ||
    !nRaw ||
    !rRaw ||
    !pRaw ||
    !saltHex ||
    !hashHex
  ) {
    return false;
  }

  if (
    !POSITIVE_INT_REGEX.test(nRaw) ||
    !POSITIVE_INT_REGEX.test(rRaw) ||
    !POSITIVE_INT_REGEX.test(pRaw)
  ) {
    return false;
  }

  if (!HEX_SALT_REGEX.test(saltHex) || !HEX_HASH_REGEX.test(hashHex)) {
    return false;
  }

  const n = Number(nRaw);
  const r = Number(rRaw);
  const p = Number(pRaw);

  // Enforce safe bounds to prevent CPU/memory DoS from tampered parameters.
  if (
    !Number.isSafeInteger(n) ||
    !Number.isSafeInteger(r) ||
    !Number.isSafeInteger(p) ||
    n < 1024 ||
    n > 65536 ||
    (n & (n - 1)) !== 0 ||
    r < 1 ||
    r > 16 ||
    p < 1 ||
    p > 4
  ) {
    return false;
  }

  const salt = Buffer.from(saltHex, "hex");
  const expectedKey = Buffer.from(hashHex, "hex");
  if (salt.length !== SCRYPT_SALT_BYTES || expectedKey.length !== SCRYPT_KEY_BYTES) {
    return false;
  }

  try {
    const requiredMem = 128 * n * r * 2;
    const derivedKey = await deriveScryptKey(plain, salt, expectedKey.length, {
      N: n,
      r,
      p,
      maxmem: Math.max(SCRYPT_MAXMEM, requiredMem),
    });

    if (derivedKey.length !== expectedKey.length) {
      return false;
    }

    return timingSafeEqual(derivedKey, expectedKey);
  } catch {
    return false;
  }
}
