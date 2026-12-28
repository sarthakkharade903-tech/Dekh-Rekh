import { NextResponse } from "next/server";
import { authenticateDeviceToken } from "@/lib/deviceIngestAuth";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      pairingCode?: string;
      deviceToken?: string;
      deviceModel?: string;
    };

    const auth = await authenticateDeviceToken(
      request,
      body.pairingCode ?? body.deviceToken
    );

    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { admin, userId, deviceId, deviceLabel } = auth.context;

    if (body.deviceModel?.trim()) {
      const safeModel = body.deviceModel.trim().slice(0, 80);
      if (deviceLabel === "Primary Android Phone" || deviceLabel === "Android Phone") {
        await admin
          .from("device_tokens")
          .update({ device_label: safeModel })
          .eq("id", deviceId);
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
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to verify device token" },
      { status: 500 }
    );
  }
}
