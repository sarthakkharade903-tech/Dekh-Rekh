import { NextResponse } from "next/server";
import { sendUserTestPush } from "@/lib/pushDispatcher";
import { createClient } from "@/lib/supabase/server";

export async function POST() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const summary = await sendUserTestPush(user.id);
    if (!summary.configured) {
      return NextResponse.json(
        { error: "VAPID keys missing in .env.local." },
        { status: 500 }
      );
    }
    if (summary.schemaMissing) {
      return NextResponse.json(
        {
          error:
            "Run supabase/migrations/004_phase4_push_and_sos.sql in Supabase SQL Editor first.",
        },
        { status: 503 }
      );
    }

    return NextResponse.json({ summary });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
