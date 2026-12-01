import crypto from "crypto";
import type { NextRequest } from "next/server";

export const MASTER_SESSION_COOKIE = "qd_master_session";
export const MASTER_SESSION_TTL_SECONDS = 3600;

interface MasterSessionPayload {
  exp: number;
}

function getMasterPin(): string {
  return process.env.MASTER_PIN || "";
}

function getSessionSecret(): string {
  return process.env.SESSION_SECRET || process.env.MASTER_PIN || "";
}

/**
 * Returns true when MASTER_PIN is configured in the server environment.
 */
export function isMasterPinConfigured(): boolean {
  return getMasterPin().length > 0;
}

/**
 * Constant-time verification of a candidate Master PIN against process.env.MASTER_PIN.
 */
export function verifyMasterPinInput(candidatePin: string): boolean {
  const configuredPin = getMasterPin();
  if (!configuredPin || typeof candidatePin !== "string" || candidatePin.length === 0) {
    return false;
  }

  // Hash both values to fixed-length 32-byte digests so timingSafeEqual
  // does not leak the configured PIN length.
  const candidateDigest = crypto.createHash("sha256").update(candidatePin, "utf8").digest();
  const configuredDigest = crypto.createHash("sha256").update(configuredPin, "utf8").digest();
  return crypto.timingSafeEqual(candidateDigest, configuredDigest);
}

/**
 * Creates an HMAC-SHA256 signed session token valid for 1 hour (3600s).
 */
export function createMasterSessionToken(): string {
  const secret = getSessionSecret();
  if (!secret) {
    throw new Error("MASTER_PIN is not configured");
  }

  const exp = Math.floor(Date.now() / 1000) + MASTER_SESSION_TTL_SECONDS;
  const payloadB64 = Buffer.from(JSON.stringify({ exp }), "utf8").toString("base64url");
  const signature = crypto
    .createHmac("sha256", secret)
    .update(payloadB64)
    .digest("base64url");

  return `${payloadB64}.${signature}`;
}

/**
 * Verifies a signed Master session token and returns its expiration timestamp in ms.
 */
export function parseAndVerifyMasterSessionToken(
  token: string | undefined
): { unlocked: boolean; expiresAt: number | null } {
  if (!isMasterPinConfigured() || !token) {
    return { unlocked: false, expiresAt: null };
  }

  const secret = getSessionSecret();
  if (!secret) {
    return { unlocked: false, expiresAt: null };
  }

  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { unlocked: false, expiresAt: null };
  }

  const [payloadB64, providedSig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(payloadB64)
    .digest("base64url");

  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (providedBuf.length !== expectedBuf.length) {
    return { unlocked: false, expiresAt: null };
  }

  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) {
    return { unlocked: false, expiresAt: null };
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as Partial<MasterSessionPayload>;

    if (typeof parsed.exp !== "number" || !Number.isFinite(parsed.exp)) {
      return { unlocked: false, expiresAt: null };
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (parsed.exp <= nowSec) {
      return { unlocked: false, expiresAt: null };
    }

    return { unlocked: true, expiresAt: parsed.exp * 1000 };
  } catch {
    return { unlocked: false, expiresAt: null };
  }
}

export function getMasterSessionStatus(req: NextRequest): {
  unlocked: boolean;
  expiresAt: number | null;
} {
  const token = req.cookies.get(MASTER_SESSION_COOKIE)?.value;
  return parseAndVerifyMasterSessionToken(token);
}

/**
 * Verifies whether the incoming request holds a valid, unexpired Master PIN session cookie.
 */
export function verifyMasterSession(req: NextRequest): boolean {
  return getMasterSessionStatus(req).unlocked;
}

export function getMasterSessionCookieOptions(maxAge = MASTER_SESSION_TTL_SECONDS) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: "/",
    maxAge,
  };
}

