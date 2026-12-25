import { NextResponse } from "next/server";
import { SCAN_VAULT_BUCKET } from "@/lib/scanVaultStorage";
import { createAdminClient } from "@/lib/supabase/admin";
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

async function purgeUserVaultStorage(userId: string): Promise<void> {
  try {
    const admin = createAdminClient();
    const { data: objects, error } = await admin.storage
      .from(SCAN_VAULT_BUCKET)
      .list(userId, { limit: 1000 });

    if (error || !objects || objects.length === 0) return;

    const paths = objects
      .map((obj) => obj.name)
      .filter(Boolean)
      .map((name) => `${userId}/${name}`);

    if (paths.length > 0) {
      await admin.storage.from(SCAN_VAULT_BUCKET).remove(paths);
    }
  } catch {
    // Do not block account deletion if Storage bucket was not provisioned yet
  }
}

export async function DELETE() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const admin = createAdminClient();

    // 1. Delete user's private Scan Vault storage objects first
    await purgeUserVaultStorage(user.id);

    // 2. Delete auth user (ON DELETE CASCADE removes profiles, family_links,
    //    threat_events, trusted_entities, device_tokens, push_subscriptions,
    //    safety_bot_messages, gmail_connections, scanned_email_logs)
    const { error: deleteErr } = await admin.auth.admin.deleteUser(user.id);

    if (deleteErr) {
      return NextResponse.json({ error: deleteErr.message }, { status: 500 });
    }

    // 3. Clear active browser session cookies cleanly
    await supabase.auth.signOut().catch(() => {});

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete account" },
      { status: 500 }
    );
  }
}