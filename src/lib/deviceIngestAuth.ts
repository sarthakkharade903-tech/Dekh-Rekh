import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";

export interface AuthenticatedDeviceContext {
  admin: SupabaseClient;
  userId: string;
  deviceId: string;
  deviceLabel: string;
  pairingCode: string;
}

const SIX_DIGIT_CODE_REGEX = /^\d{6}$/;

export function extractPairingCode(
  request: Request,
  bodyToken?: unknown
): string | null {
  const headerToken = request.headers.get("x-device-token")?.trim();
  if (headerToken && SIX_DIGIT_CODE_REGEX.test(headerToken)) {
    return headerToken;
  }

  const authHeader = request.headers.get("authorization")?.trim();
  if (authHeader?.toLowerCase().startsWith("bearer ")) {
    const bearer = authHeader.slice(7).trim();
    if (SIX_DIGIT_CODE_REGEX.test(bearer)) {
      return bearer;
    }
  }

  if (typeof bodyToken === "string") {
    const cleaned = bodyToken.trim();
    if (SIX_DIGIT_CODE_REGEX.test(cleaned)) {
      return cleaned;
    }
  }

  try {
    const url = new URL(request.url);
    const queryToken = url.searchParams.get("token")?.trim();
    if (queryToken && SIX_DIGIT_CODE_REGEX.test(queryToken)) {
      return queryToken;
    }
  } catch {
    // ignore malformed URL
  }

  return null;
}

export async function authenticateDeviceToken(
  request: Request,
  bodyToken?: unknown
): Promise<
  | { ok: true; context: AuthenticatedDeviceContext }
  | { ok: false; status: number; error: string }
> {
  const pairingCode = extractPairingCode(request, bodyToken);
  if (!pairingCode) {
    return {
      ok: false,
      status: 401,
      error: "Missing or invalid 6-digit device pairing token.",
    };
  }

  const admin = createAdminClient();
  const { data: tokenRow, error } = await admin
    .from("device_tokens")
    .select("id, user_id, device_label, is_active")
    .eq("pairing_code", pairingCode)
    .eq("is_active", true)
    .maybeSingle();

  if (error) {
    return {
      ok: false,
      status: 500,
      error: error.message,
    };
  }

  if (!tokenRow) {
    return {
      ok: false,
      status: 401,
      error: "Device token is invalid or has been revoked in Settings.",
    };
  }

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
      pairingCode,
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
