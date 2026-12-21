import crypto from "node:crypto";
import { NextResponse } from "next/server";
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

    const { data, error } = await supabase
      .from("device_tokens")
      .insert({
        user_id: user.id,
        pairing_code: pairingCode,
        device_label: deviceLabel,
        platform: "android",
        is_active: true,
      })
      .select("id, pairing_code, device_label, platform, is_active, created_at")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ deviceToken: data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
