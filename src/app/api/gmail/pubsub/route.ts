import { NextResponse } from "next/server";
import { syncGmailMessagesForUser } from "@/lib/gmail/client";
import { createAdminClient } from "@/lib/supabase/admin";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const expectedSecret = process.env.GMAIL_PUBSUB_SECRET?.trim();
    if (expectedSecret) {
      const url = new URL(request.url);
      const tokenParam =
        url.searchParams.get("token") ||
        request.headers.get("x-pubsub-secret") ||
        "";
      if (tokenParam !== expectedSecret) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    const payload = (await request.json().catch(() => ({}))) as {
      message?: { data?: string };
    };
    const encodedData = payload.message?.data;
    if (!encodedData) {
      return NextResponse.json({ ok: true, ignored: true }, { status: 200 });
    }

    const decoded = JSON.parse(
      Buffer.from(encodedData, "base64").toString("utf8")
    ) as { emailAddress?: string; historyId?: string | number };

    const emailAddress = decoded.emailAddress?.trim().toLowerCase();
    if (!emailAddress) {
      return NextResponse.json({ ok: true, ignored: true }, { status: 200 });
    }

    const admin = createAdminClient();
    const { data: conn } = await admin
      .from("gmail_connections")
      .select("user_id, last_history_id")
      .ilike("gmail_address", emailAddress)
      .maybeSingle();

    if (!conn) {
      return NextResponse.json({ ok: true, unknownMailbox: true }, { status: 200 });
    }

    const result = await syncGmailMessagesForUser(conn.user_id, {
      fromHistoryId: conn.last_history_id,
      requestUrl: request.url,
    });

    if (decoded.historyId) {
      await admin
        .from("gmail_connections")
        .update({ last_history_id: String(decoded.historyId) })
        .eq("user_id", conn.user_id);
    }

    return NextResponse.json({
      ok: true,
      scannedCount: result.scannedCount,
      flaggedCount: result.flaggedCount,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Pub/Sub processing error" },
      { status: 500 }
    );
  }
}
