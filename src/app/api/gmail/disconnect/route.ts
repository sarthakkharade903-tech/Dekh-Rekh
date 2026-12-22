import { NextResponse } from "next/server";
import {
  loadAndDecryptGmailRefreshToken,
  revokeGoogleToken,
} from "@/lib/gmail/client";
import { createAdminClient } from "@/lib/supabase/admin";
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

    const existing = await loadAndDecryptGmailRefreshToken(user.id).catch(
      () => null
    );
    if (existing?.refreshToken) {
      await revokeGoogleToken(existing.refreshToken);
    }

    const admin = createAdminClient();
    await Promise.all([
      admin.from("gmail_connections").delete().eq("user_id", user.id),
      admin.from("scanned_email_logs").delete().eq("user_id", user.id),
    ]);

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to disconnect Gmail" },
      { status: 500 }
    );
  }
}
