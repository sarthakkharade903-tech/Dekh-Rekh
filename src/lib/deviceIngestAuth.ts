import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";

export interface AuthenticatedDeviceContext {
  admin: SupabaseClient;
  userId: string;
  deviceId: string;
  deviceLabel: string;
  authKind: "device_token" | "pairing_code";
  hasHardeningSchema: boolean;
}

export type DeviceCredential =
  | { kind: "device_token"; value: string }
  | { kind: "pairing_code"; value: string };

export const PAIRING_CODE_TTL_MS = 15 * 60 * 1000;
export const DEVICE_AUTH_MAX_FAILURES = 10;
export const DEVICE_AUTH_WINDOW_MS = 15 * 60 * 1000;

const SIX_DIGIT_CODE_REGEX = /^\d{6}$/;
const DEVICE_TOKEN_REGEX = /^drk_[0-9a-f]{64}$/;

interface RateBucket {
  count: number;
  resetAt: number;
}

const failureBuckets = new Map<string, RateBucket>();

function pruneExpiredBuckets(now: number) {
  if (failureBuckets.size < 500) return;
  for (const [key, bucket] of failureBuckets.entries()) {
    if (bucket.resetAt <= now) {
      failureBuckets.delete(key);
    }
  }
}

export function resetDeviceAuthRateLimiterForTests(): void {
  failureBuckets.clear();
}

export function getClientRateLimitKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const firstIp = forwarded.split(",")[0]?.trim();
    if (firstIp) return firstIp;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

export function checkDeviceAuthRateLimit(
  clientKey: string,
  now = Date.now()
): { blocked: false } | { blocked: true; retryAfterSeconds: number } {
  const bucket = failureBuckets.get(clientKey);
  if (!bucket) return { blocked: false };
  if (bucket.resetAt <= now) {
    failureBuckets.delete(clientKey);
    return { blocked: false };
  }
  if (bucket.count >= DEVICE_AUTH_MAX_FAILURES) {
    return {
      blocked: true,
      retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    };
  }
  return { blocked: false };
}

export function recordDeviceAuthFailure(
  clientKey: string,
  now = Date.now()
): void {
  pruneExpiredBuckets(now);
  const existing = failureBuckets.get(clientKey);
  if (!existing || existing.resetAt <= now) {
    failureBuckets.set(clientKey, {
      count: 1,
      resetAt: now + DEVICE_AUTH_WINDOW_MS,
    });
    return;
  }
  existing.count += 1;
}

export function clearDeviceAuthFailures(clientKey: string): void {
  failureBuckets.delete(clientKey);
}

export function generateHighEntropyDeviceToken(): string {
  return `drk_${crypto.randomBytes(32).toString("hex")}`;
}

export function hashDeviceToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function safeEqualHexHash(actualHex: string, expectedHex: string): boolean {
  if (!/^[0-9a-f]{64}$/i.test(actualHex) || !/^[0-9a-f]{64}$/i.test(expectedHex)) {
    return false;
  }
  return crypto.timingSafeEqual(
    Buffer.from(actualHex.toLowerCase(), "hex"),
    Buffer.from(expectedHex.toLowerCase(), "hex")
  );
}

export function isMissingHardeningColumns(
  error: { code?: string; message?: string } | null | undefined
): boolean {
  if (!error) return false;
  if (error.code === "42703" || error.code === "PGRST204") return true;
  const msg = (error.message ?? "").toLowerCase();
  const referencesColumn =
    msg.includes("token_hash") ||
    msg.includes("pairing_expires_at") ||
    msg.includes("paired_at") ||
    msg.includes("failed_attempts");
  return (
    referencesColumn &&
    (msg.includes("does not exist") || msg.includes("schema cache"))
  );
}

function parseCredentialString(raw: string | null | undefined): DeviceCredential | null {
  const cleaned = raw?.trim() ?? "";
  if (!cleaned) return null;
  if (DEVICE_TOKEN_REGEX.test(cleaned)) {
    return { kind: "device_token", value: cleaned };
  }
  if (SIX_DIGIT_CODE_REGEX.test(cleaned)) {
    return { kind: "pairing_code", value: cleaned };
  }
  return null;
}

/**
 * Extracts a device credential strictly from headers (`x-device-token` or
 * `Authorization: Bearer ...`), and optionally from the JSON body during
 * `/api/ingest/pair`. Never accepts URL query parameters (`?token=`).
 */
export function extractDeviceCredential(
  request: Request,
  options?: { bodyToken?: unknown; allowBodyToken?: boolean }
): DeviceCredential | null {
  const headerToken = parseCredentialString(request.headers.get("x-device-token"));
  if (headerToken) return headerToken;

  const authHeader = request.headers.get("authorization")?.trim();
  if (authHeader?.toLowerCase().startsWith("bearer ")) {
    const bearer = parseCredentialString(authHeader.slice(7));
    if (bearer) return bearer;
  }

  if (options?.allowBodyToken && typeof options.bodyToken === "string") {
    const fromBody = parseCredentialString(options.bodyToken);
    if (fromBody) return fromBody;
  }

  return null;
}

export async function authenticateDeviceToken(
  request: Request,
  bodyToken?: unknown,
  options?: { allowPairingCode?: boolean; allowBodyToken?: boolean }
): Promise<
  | { ok: true; context: AuthenticatedDeviceContext }
  | { ok: false; status: number; error: string; retryAfterSeconds?: number }
> {
  const clientKey = getClientRateLimitKey(request);
  const limit = checkDeviceAuthRateLimit(clientKey);
  if (limit.blocked) {
    return {
      ok: false,
      status: 429,
      error: "Too many failed device authentication attempts. Try again later.",
      retryAfterSeconds: limit.retryAfterSeconds,
    };
  }

  const credential = extractDeviceCredential(request, {
    bodyToken,
    allowBodyToken: Boolean(options?.allowBodyToken),
  });

  if (!credential) {
    recordDeviceAuthFailure(clientKey);
    return {
      ok: false,
      status: 401,
      error:
        "Missing or invalid device token header. Provide x-device-token or Authorization: Bearer (query ?token= is not accepted).",
    };
  }

  const admin = createAdminClient();

  if (credential.kind === "device_token") {
    const tokenHash = hashDeviceToken(credential.value);
    const { data: tokenRow, error } = await admin
      .from("device_tokens")
      .select("id, user_id, device_label, is_active, token_hash")
      .eq("token_hash", tokenHash)
      .eq("is_active", true)
      .maybeSingle();

    if (error) {
      if (isMissingHardeningColumns(error)) {
        return {
          ok: false,
          status: 503,
          error:
            "Bearer device tokens require migration 010 (token_hash column).",
        };
      }
      return { ok: false, status: 500, error: error.message };
    }

    if (
      !tokenRow ||
      typeof tokenRow.token_hash !== "string" ||
      !safeEqualHexHash(tokenHash, tokenRow.token_hash)
    ) {
      recordDeviceAuthFailure(clientKey);
      return {
        ok: false,
        status: 401,
        error: "Device token is invalid or has been revoked in Settings.",
      };
    }

    clearDeviceAuthFailures(clientKey);
    const { error: heartbeatError } = await admin
      .from("device_tokens")
      .update({ last_seen_at: new Date().toISOString() })
      .eq("id", tokenRow.id);
    if (heartbeatError) {
      // Heartbeat updates must never fail ingestion.
    }

    return {
      ok: true,
      context: {
        admin,
        userId: tokenRow.user_id,
        deviceId: tokenRow.id,
        deviceLabel: tokenRow.device_label || "Android Phone",
        authKind: "device_token",
        hasHardeningSchema: true,
      },
    };
  }

  if (options?.allowPairingCode === false) {
    recordDeviceAuthFailure(clientKey);
    return {
      ok: false,
      status: 401,
      error: "Pairing codes are only accepted during /api/ingest/pair.",
    };
  }

  let hasHardeningSchema = true;
  let tokenRow: {
    id: string;
    user_id: string;
    device_label: string | null;
    is_active: boolean;
    token_hash?: string | null;
    pairing_expires_at?: string | null;
  } | null = null;

  const richLookup = await admin
    .from("device_tokens")
    .select("id, user_id, device_label, is_active, token_hash, pairing_expires_at")
    .eq("pairing_code", credential.value)
    .eq("is_active", true)
    .maybeSingle();

  if (richLookup.error && isMissingHardeningColumns(richLookup.error)) {
    hasHardeningSchema = false;
    const legacyLookup = await admin
      .from("device_tokens")
      .select("id, user_id, device_label, is_active")
      .eq("pairing_code", credential.value)
      .eq("is_active", true)
      .maybeSingle();

    if (legacyLookup.error) {
      return { ok: false, status: 500, error: legacyLookup.error.message };
    }
    tokenRow = legacyLookup.data;
  } else if (richLookup.error) {
    return { ok: false, status: 500, error: richLookup.error.message };
  } else {
    tokenRow = richLookup.data;
  }

  if (!tokenRow) {
    recordDeviceAuthFailure(clientKey);
    return {
      ok: false,
      status: 401,
      error: "Device token is invalid or has been revoked in Settings.",
    };
  }

  if (hasHardeningSchema && tokenRow.token_hash) {
    recordDeviceAuthFailure(clientKey);
    return {
      ok: false,
      status: 401,
      error:
        "Pairing code has already been exchanged. Use the issued Bearer device token.",
    };
  }

  if (
    hasHardeningSchema &&
    tokenRow.pairing_expires_at &&
    Date.parse(tokenRow.pairing_expires_at) <= Date.now()
  ) {
    recordDeviceAuthFailure(clientKey);
    return {
      ok: false,
      status: 401,
      error: "Pairing code has expired. Generate a new code in Settings.",
    };
  }

  clearDeviceAuthFailures(clientKey);
  const { error: heartbeatError } = await admin
    .from("device_tokens")
    .update({ last_seen_at: new Date().toISOString() })
    .eq("id", tokenRow.id);
  if (heartbeatError) {
    // Heartbeat updates must never fail ingestion.
  }

  return {
    ok: true,
    context: {
      admin,
      userId: tokenRow.user_id,
      deviceId: tokenRow.id,
      deviceLabel: tokenRow.device_label || "Android Phone",
      authKind: "pairing_code",
      hasHardeningSchema,
    },
  };
}

export async function hasRecentMatchingThreat(
  admin: SupabaseClient,
  params: {
    userId: string;
    source: "message" | "call";
    snippetNeedle?: string;
    phoneNeedle?: string;
    windowSeconds?: number;
  }
): Promise<{ id: string; riskLevel: string; riskScore: number } | null> {
  const windowMs = (params.windowSeconds ?? 90) * 1000;
  const sinceIso = new Date(Date.now() - windowMs).toISOString();

  const { data } = await admin
    .from("threat_events")
    .select("id, flagged_snippet, indicators, risk_level, risk_score")
    .eq("user_id", params.userId)
    .eq("source", params.source)
    .gte("created_at", sinceIso)
    .order("created_at", { ascending: false })
    .limit(10);

  if (!data || data.length === 0) return null;

  const targetSnippet = params.snippetNeedle?.trim().toLowerCase();
  const targetPhone = params.phoneNeedle?.replace(/\D/g, "").slice(-10);

  for (const row of data) {
    if (
      targetSnippet &&
      typeof row.flagged_snippet === "string" &&
      row.flagged_snippet.trim().toLowerCase() === targetSnippet
    ) {
      return {
        id: row.id,
        riskLevel: row.risk_level,
        riskScore: row.risk_score,
      };
    }
    if (targetPhone && targetPhone.length >= 6) {
      const ind = (row.indicators ?? {}) as { phoneNumber?: string };
      const rowDigits = (ind.phoneNumber ?? "").replace(/\D/g, "").slice(-10);
      if (rowDigits && rowDigits === targetPhone) {
        return {
          id: row.id,
          riskLevel: row.risk_level,
          riskScore: row.risk_score,
        };
      }
    }
  }

  return null;
}
