import { NextResponse } from "next/server";
import {
  getGoogleOAuthConfig,
  loadAndDecryptGmailRefreshToken,
  refreshGoogleAccessToken,
  startGmailWatch,
} from "@/lib/gmail/client";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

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

    const topicName = process.env.GMAIL_PUBSUB_TOPIC?.trim();
    if (!topicName) {
      return NextResponse.json(
        {
          configured: false,
          error:
            "GMAIL_PUBSUB_TOPIC is not set yet. On localhost use 'Scan Recent Inbox Now'; set GMAIL_PUBSUB_TOPIC once deployed on HTTPS.",
        },
        { status: 400 }
      );
    }

    const config = getGoogleOAuthConfig(request.url);
    if (!config) {
      return NextResponse.json(
        { error: "Google OAuth config missing" },
        { status: 400 }
      );
    }

    const conn = await loadAndDecryptGmailRefreshToken(user.id);
    if (!conn) {
      return NextResponse.json(
        { error: "No Gmail account connected." },
        { status: 404 }
      );
    }

    const accessToken = await refreshGoogleAccessToken(
      conn.refreshToken,
      config
    );
    const watch = await startGmailWatch(accessToken, topicName);

    const admin = createAdminClient();
    await admin
      .from("gmail_connections")
      .update({
        last_history_id: watch.historyId,
        watch_expiration: watch.expirationIso,
      })
      .eq("user_id", user.id);

    return NextResponse.json({
      configured: true,
      historyId: watch.historyId,
      watchExpiration: watch.expirationIso,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to register watch()" },
      { status: 500 }
    );
  }
}
