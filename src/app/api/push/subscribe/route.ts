import { NextResponse } from "next/server";
import { isWebPushConfigured } from "@/lib/pushDispatcher";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data, error } = await supabase
      .from("push_subscriptions")
      .select("id, endpoint")
      .eq("user_id", user.id);

    if (error) {
      const schemaPending =
        error.code === "42P01" || error.message.includes("does not exist");
      return NextResponse.json({
        vapidConfigured: isWebPushConfigured(),
        vapidPublicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() || null,
        subscribedCount: 0,
        endpoints: [],
        schemaPending,
      });
    }

    return NextResponse.json({
      vapidConfigured: isWebPushConfigured(),
      vapidPublicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() || null,
      subscribedCount: (data ?? []).length,
      endpoints: (data ?? []).map((d) => d.endpoint),
      schemaPending: false,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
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

    const body = (await request.json()) as {
      endpoint?: string;
      keys?: { p256dh?: string; auth?: string };
    };

    const endpoint = body.endpoint?.trim();
    const p256dh = body.keys?.p256dh?.trim();
    const auth = body.keys?.auth?.trim();

    if (!endpoint || !p256dh || !auth) {
      return NextResponse.json(
        { error: "Invalid browser PushSubscription payload." },
        { status: 400 }
      );
    }

    // Use admin client after verifying authenticated user so same-browser multi-account testing
    // smoothly reassigns endpoint ownership without RLS collision on unique(endpoint).
    const admin = createAdminClient();
    const { error } = await admin.from("push_subscriptions").upsert(
      {
        user_id: user.id,
        endpoint,
        p256dh,
        auth,
        user_agent: (request.headers.get("user-agent") || "").slice(0, 240),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "endpoint" }
    );

    if (error) {
      const missing =
        error.code === "42P01" || error.message.includes("does not exist");
      return NextResponse.json(
        {
          error: missing
            ? "Run supabase/migrations/004_phase4_push_and_sos.sql in Supabase SQL Editor first."
            : error.message,
          schemaPending: missing,
        },
        { status: missing ? 503 : 500 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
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
      endpoint?: string;
    };

    if (body.endpoint?.trim()) {
      await supabase
        .from("push_subscriptions")
        .delete()
        .eq("user_id", user.id)
        .eq("endpoint", body.endpoint.trim());
    } else {
      await supabase
        .from("push_subscriptions")
        .delete()
        .eq("user_id", user.id);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
