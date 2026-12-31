import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  isMissingHardeningColumns,
  PAIRING_CODE_TTL_MS,
} from "@/lib/deviceIngestAuth";
import { createClient } from "@/lib/supabase/server";

function generateSixDigitToken(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      deviceLabel?: string;
    };

    const deviceLabel = body.deviceLabel?.trim() || "Primary Android Phone";
    const pairingCode = generateSixDigitToken();
    const pairingExpiresAt = new Date(
      Date.now() + PAIRING_CODE_TTL_MS
    ).toISOString();

    const baseInsert = {
      user_id: user.id,
      pairing_code: pairingCode,
      device_label: deviceLabel,
      platform: "android",
      is_active: true,
    };

    let insertResult = await supabase
      .from("device_tokens")
      .insert({ ...baseInsert, pairing_expires_at: pairingExpiresAt })
      .select("id, pairing_code, device_label, platform, is_active, created_at")
      .single();

    if (insertResult.error && isMissingHardeningColumns(insertResult.error)) {
      insertResult = await supabase
        .from("device_tokens")
        .insert(baseInsert)
        .select("id, pairing_code, device_label, platform, is_active, created_at")
        .single();
    }

    if (insertResult.error) {
      return NextResponse.json(
        { error: insertResult.error.message },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { deviceToken: insertResult.data, pairingExpiresAt },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
