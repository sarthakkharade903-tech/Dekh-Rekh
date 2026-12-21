import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { ThreatStatus } from "@/types/unityvault";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as {
      status?: ThreatStatus;
      familyNote?: string;
    };

    const { data: existing, error: fetchErr } = await supabase
      .from("threat_events")
      .select("id, user_id, title_i18n, indicators")
      .eq("id", id)
      .maybeSingle();

    if (fetchErr || !existing) {
      return NextResponse.json(
        { error: fetchErr?.message || "Alert not found" },
        { status: 404 }
      );
    }

    const updates: Record<string, unknown> = {
      reviewed_by: user.id,
    };

    if (
      body.status &&
      [
        "open",
        "family_acknowledged",
        "marked_safe",
        "confirmed_scam",
      ].includes(body.status)
    ) {
      updates.status = body.status;
    }

    if (typeof body.familyNote === "string" && body.familyNote.trim()) {
      updates.family_note = body.familyNote.trim();
    }

    const { error: updateErr } = await supabase
      .from("threat_events")
      .update(updates)
      .eq("id", id);

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 });
    }

    // If marked safe, automatically add sender/phone/UPI to owner's whitelist
    if (body.status === "marked_safe") {
      const indicators = (existing.indicators || {}) as {
        upiAddress?: string;
        phoneNumber?: string;
        senderLabel?: string;
      };
      const entityValue =
        indicators.upiAddress ||
        indicators.phoneNumber ||
        indicators.senderLabel;

      if (entityValue) {
        const entityType = indicators.upiAddress
          ? "upi_id"
          : indicators.phoneNumber
            ? "phone"
            : "sender";

        const { data: dup } = await supabase
          .from("trusted_entities")
          .select("id")
          .eq("user_id", existing.user_id)
          .eq("entity_value", entityValue)
          .maybeSingle();

        if (!dup) {
          const { data: reviewerProfile } = await supabase
            .from("profiles")
            .select("full_name")
            .eq("id", user.id)
            .maybeSingle();

          const titleEn =
            ((existing.title_i18n as { en?: string } | null)?.en ||
              "Verified Alert") ??
            "Verified Alert";

          await supabase.from("trusted_entities").insert({
            user_id: existing.user_id,
            entity_type: entityType,
            entity_value: entityValue,
            label: titleEn,
            added_by_id: user.id,
            added_by_name: reviewerProfile?.full_name || user.email || "Family",
          });
        }
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
