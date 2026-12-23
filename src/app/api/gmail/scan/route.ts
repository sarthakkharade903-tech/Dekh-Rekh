import { NextResponse } from "next/server";
import { syncGmailMessagesForUser } from "@/lib/gmail/client";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 60;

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
      maxMessages?: number;
      rescan?: boolean;
    };

    const result = await syncGmailMessagesForUser(user.id, {
      maxMessages: Math.min(5, Math.max(1, body.maxMessages ?? 5)),
      rescan: Boolean(body.rescan),
      requestUrl: request.url,
      abortSignal: request.signal,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to scan Gmail inbox",
      },
      { status: 500 }
    );
  }
}
