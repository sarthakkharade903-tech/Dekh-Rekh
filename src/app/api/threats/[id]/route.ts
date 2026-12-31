import { NextResponse } from "next/server";
import {
  analyzePhoneFormatAndSeries,
  buildPhoneMatchCandidates,
} from "@/lib/phoneSeries";
import { deleteVaultPaths } from "@/lib/scanVaultStorage";
import { isMissingCreatedByColumn } from "@/lib/scamDirectoryAuth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  extractEntities,
  normalizePhoneDigits,
} from "@/lib/threat-engine/extractors";
import type { ThreatStatus, VaultAttachment } from "@/types/unityvault";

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

    let existing: {
      id: string;
      user_id: string;
      is_private?: boolean;
      title_i18n: unknown;
      indicators: unknown;
      flagged_snippet: string;
    } | null = null;
    let fetchErr: { message: string; code?: string } | null = null;

    const richFetch = await supabase
      .from("threat_events")
      .select("id, user_id, is_private, title_i18n, indicators, flagged_snippet")
      .eq("id", id)
      .maybeSingle();

    if (
      richFetch.error &&
      (richFetch.error.code === "42703" ||
        richFetch.error.message.includes("is_private"))
    ) {
      const legacyFetch = await supabase
        .from("threat_events")
        .select("id, user_id, title_i18n, indicators, flagged_snippet")
        .eq("id", id)
        .maybeSingle();
      existing = legacyFetch.data;
      fetchErr = legacyFetch.error;
    } else {
      existing = richFetch.data as typeof existing;
      fetchErr = richFetch.error;
    }

    if (fetchErr || !existing) {
      return NextResponse.json(
        { error: fetchErr?.message || "Alert not found" },
        { status: 404 }
      );
    }

    // Defense-in-depth: private Safe Vault items can only be modified by their owner.
    if (existing.is_private && existing.user_id !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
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

    const blockedEntities: string[] = [];

    // If confirmed scam, add/increment any phone numbers in scam_numbers blocklist
    // and collect blocked URLs / UPI handles for immediate toast transparency.
    if (body.status === "confirmed_scam") {
      const indicators = (existing.indicators || {}) as {
        phoneNumber?: string;
        urls?: string[];
        upiAddress?: string;
      };

      const extracted = extractEntities(
        existing.flagged_snippet || "",
        indicators.phoneNumber
      );

      const candidatePhones = new Set<string>();
      if (indicators.phoneNumber) {
        candidatePhones.add(indicators.phoneNumber);
      }
      for (const p of extracted.phoneNumbers) {
        candidatePhones.add(p);
      }

      const titleEn =
        ((existing.title_i18n as { en?: string } | null)?.en ||
          "Confirmed Scam Caller") ??
        "Confirmed Scam Caller";

      const admin = createAdminClient();
      const processedFormatted = new Set<string>();

      for (const rawPhone of candidatePhones) {
        const series = analyzePhoneFormatAndSeries(rawPhone);
        if (
          !series.digitsOnly ||
          series.digitsOnly.length < 6 ||
          series.kind === "1930-helpline" ||
          series.kind === "1800-tollfree" ||
          series.kind === "1600-financial"
        ) {
          continue;
        }

        const norm = normalizePhoneDigits(rawPhone);
        const canonicalPhone =
          series.kind === "10-digit-mobile"
            ? series.normalizedDisplay
            : series.e164Candidate || norm.formatted91 || rawPhone.trim();
        if (!canonicalPhone || processedFormatted.has(canonicalPhone)) {
          continue;
        }
        processedFormatted.add(canonicalPhone);

        const candidates = buildPhoneMatchCandidates(rawPhone);
        const { data: existingScam } = await admin
          .from("scam_numbers")
          .select("id, report_count, risk_level")
          .in("phone_number", candidates)
          .limit(1)
          .maybeSingle();

        if (existingScam) {
          // Do not allow a single user confirmation to flip global is_verified_scam.
          const nextCount = (existingScam.report_count ?? 1) + 1;
          const nextRiskLevel =
            nextCount >= 5
              ? "critical"
              : existingScam.risk_level === "low"
                ? "medium"
                : existingScam.risk_level;
          await admin
            .from("scam_numbers")
            .update({
              report_count: nextCount,
              risk_level: nextRiskLevel,
            })
            .eq("id", existingScam.id);
        } else {
          const baseInsert = {
            phone_number: canonicalPhone,
            category: titleEn.slice(0, 100),
            series_type: norm.series,
            risk_level: series.kind === "140-promo" ? "medium" : "high",
            report_count: 1,
            notes: "Confirmed via Family Shield investigation.",
            is_verified_scam: false,
          };
          const ins = await admin
            .from("scam_numbers")
            .insert({ ...baseInsert, created_by: user.id });
          if (ins.error && isMissingCreatedByColumn(ins.error)) {
            await admin.from("scam_numbers").insert(baseInsert);
          }
        }
        blockedEntities.push(canonicalPhone);
      }

      if (indicators.upiAddress) {
        blockedEntities.push(indicators.upiAddress);
      }
      for (const urlStr of indicators.urls ?? []) {
        try {
          blockedEntities.push(new URL(urlStr).hostname);
        } catch {
          blockedEntities.push(urlStr);
        }
      }
    }

    return NextResponse.json({ ok: true, blockedEntities });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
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

    // Check permission via RLS select (owner or linked active protector with consent)
    let existingRow: {
      id: string;
      user_id: string;
      is_private?: boolean;
      attachments?: VaultAttachment[];
    } | null = null;

    const richSelect = await supabase
      .from("threat_events")
      .select("id, user_id, is_private, attachments")
      .eq("id", id)
      .maybeSingle();

    if (
      richSelect.error &&
      (richSelect.error.code === "42703" ||
        richSelect.error.message.includes("attachments") ||
        richSelect.error.message.includes("is_private"))
    ) {
      const legacySelect = await supabase
        .from("threat_events")
        .select("id, user_id")
        .eq("id", id)
        .maybeSingle();
      existingRow = legacySelect.data;
    } else {
      existingRow = richSelect.data as typeof existingRow;
    }

    if (!existingRow) {
      return NextResponse.json(
        { error: richSelect.error?.message || "Alert not found" },
        { status: 404 }
      );
    }

    // Defense-in-depth: private Safe Vault items can only be deleted by their owner.
    if (existingRow.is_private && existingRow.user_id !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Perform permanent delete cleanly via admin client after RLS ownership/protector verification
    const admin = createAdminClient();
    const { error: delErr } = await admin
      .from("threat_events")
      .delete()
      .eq("id", id);

    if (delErr) {
      return NextResponse.json({ error: delErr.message }, { status: 500 });
    }

    const storagePaths = Array.isArray(existingRow.attachments)
      ? existingRow.attachments
          .map((a) => a.storagePath)
          .filter((p): p is string => Boolean(p))
      : [];
    if (storagePaths.length > 0) {
      await deleteVaultPaths(storagePaths);
    }

    return NextResponse.json({ ok: true, deletedId: id });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
