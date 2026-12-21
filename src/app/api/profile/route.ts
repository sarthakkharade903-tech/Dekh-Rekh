import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function PATCH(request: Request) {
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
      preferredLang?: string;
      fullName?: string;
      phone?: string;
    };

    const updates: Record<string, string> = {
      updated_at: new Date().toISOString(),
    };

    if (
      body.preferredLang &&
      ["en", "hi", "mr"].includes(body.preferredLang)
    ) {
      updates.preferred_lang = body.preferredLang;
    }

    if (typeof body.fullName === "string" && body.fullName.trim()) {
      updates.full_name = body.fullName.trim();
    }

    if (typeof body.phone === "string") {
      updates.phone = body.phone.trim();
    }

    let { error } = await supabase
      .from("profiles")
      .update(updates)
      .eq("id", user.id);

    // Gracefully handle pre-migration 004 if profiles.phone column doesn't exist yet
    if (error && error.message.includes("phone") && "phone" in updates) {
      const rest = { ...updates };
      delete rest.phone;
      const retry = await supabase
        .from("profiles")
        .update(rest)
        .eq("id", user.id);
      error = retry.error;
    }

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (updates.full_name || updates.preferred_lang) {
      await supabase.auth.updateUser({
        data: {
          ...(updates.full_name ? { full_name: updates.full_name } : {}),
          ...(updates.preferred_lang
            ? { preferred_lang: updates.preferred_lang }
            : {}),
        },
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
