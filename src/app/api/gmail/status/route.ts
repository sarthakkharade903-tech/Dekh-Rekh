import { NextResponse } from "next/server";
import { getGoogleOAuthConfig, isSchemaMissingError } from "@/lib/gmail/client";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const oauthConfigured = Boolean(getGoogleOAuthConfig(request.url));
    const pubsubConfigured = Boolean(process.env.GMAIL_PUBSUB_TOPIC?.trim());

    const { data, error } = await supabase
      .from("gmail_connections")
      .select(
        "gmail_address, last_history_id, watch_expiration, last_scanned_at, last_scan_summary, created_at"
      )
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) {
      if (isSchemaMissingError(error)) {
        return NextResponse.json({
          connected: false,
          oauthConfigured,
          pubsubConfigured,
          schemaPending: true,
        });
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!data) {
      return NextResponse.json({
        connected: false,
        oauthConfigured,
        pubsubConfigured,
        schemaPending: false,
      });
    }

    return NextResponse.json({
      connected: true,
      gmailAddress: data.gmail_address,
      lastHistoryId: data.last_history_id,
      watchExpiration: data.watch_expiration,
      lastScannedAt: data.last_scanned_at,
      lastScanSummary: data.last_scan_summary ?? null,
      oauthConfigured,
      pubsubConfigured,
      schemaPending: false,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
