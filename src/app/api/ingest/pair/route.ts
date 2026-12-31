import { NextResponse } from "next/server";
import {
  authenticateDeviceToken,
  generateHighEntropyDeviceToken,
  hashDeviceToken,
} from "@/lib/deviceIngestAuth";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      pairingCode?: string;
      deviceToken?: string;
      deviceModel?: string;
    };

    const auth = await authenticateDeviceToken(
      request,
      body.pairingCode ?? body.deviceToken,
      { allowPairingCode: true, allowBodyToken: true }
    );

    if (!auth.ok) {
      return NextResponse.json(
        { error: auth.error },
        {
          status: auth.status,
          headers: auth.retryAfterSeconds
            ? { "Retry-After": String(auth.retryAfterSeconds) }
            : undefined,
        }
      );
    }

    const { admin, userId, deviceId, deviceLabel, authKind, hasHardeningSchema } =
      auth.context;

    const updates: Record<string, unknown> = {};
    if (body.deviceModel?.trim()) {
      const safeModel = body.deviceModel.trim().slice(0, 80);
      if (
        deviceLabel === "Primary Android Phone" ||
        deviceLabel === "Android Phone"
      ) {
        updates.device_label = safeModel;
      }
    }

    // Exchange a one-time 6-digit pairing code for a 256-bit bearer token
    // when migration 010 (token_hash column) has been applied.
    let issuedDeviceToken: string | null = null;
    if (authKind === "pairing_code" && hasHardeningSchema) {
      const rawToken = generateHighEntropyDeviceToken();
      updates.token_hash = hashDeviceToken(rawToken);
      updates.paired_at = new Date().toISOString();
      issuedDeviceToken = rawToken;
    }

    if (Object.keys(updates).length > 0) {
      let query = admin
        .from("device_tokens")
        .update(updates)
        .eq("id", deviceId);
      if (issuedDeviceToken) {
        query = query.is("token_hash", null);
      }
      const { data: updatedRow, error: updateErr } = await query
        .select("id")
        .maybeSingle();
      if (issuedDeviceToken && updateErr) {
        return NextResponse.json(
          { error: "Failed to persist paired device token." },
          { status: 500 }
        );
      }
      if (issuedDeviceToken && !updatedRow) {
        return NextResponse.json(
          { error: "Pairing code has already been exchanged." },
          { status: 401 }
        );
      }
    }

    const { data: profile } = await admin
      .from("profiles")
      .select("full_name, preferred_lang")
      .eq("id", userId)
      .maybeSingle();

    return NextResponse.json({
      ok: true,
      deviceId,
      deviceLabel,
      ownerName: profile?.full_name || "Dekh-Rekh Member",
      preferredLang: profile?.preferred_lang || "en",
      ...(issuedDeviceToken ? { deviceToken: issuedDeviceToken } : {}),
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to verify device token",
      },
      { status: 500 }
    );
  }
}
