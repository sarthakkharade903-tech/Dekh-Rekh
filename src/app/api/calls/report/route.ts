import { NextResponse } from "next/server";
import {
  analyzePhoneFormatAndSeries,
  buildPhoneMatchCandidates,
} from "@/lib/phoneSeries";
import {
  ALLOWED_SCAM_RISK_LEVELS,
  canMutateScamRecord,
  isMissingCreatedByColumn,
  resolveUserReportedRiskLevel,
} from "@/lib/scamDirectoryAuth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { RiskLevel, ScamNumberRecord } from "@/types/unityvault";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface ScamRow {
  id: string;
  phone_number: string;
  category: string;
  series_type: string;
  risk_level: string;
  report_count: number;
  notes: string;
  is_verified_scam: boolean;
  created_by?: string | null;
}

function mapScamRow(row: ScamRow, currentUserId?: string): ScamNumberRecord {
  return {
    id: row.id,
    phoneNumber: row.phone_number,
    category: row.category,
    seriesType: row.series_type,
    riskLevel: (ALLOWED_SCAM_RISK_LEVELS.has(row.risk_level as RiskLevel)
      ? row.risk_level
      : "high") as RiskLevel,
    reportCount: row.report_count,
    notes: row.notes,
    isVerifiedScam: Boolean(row.is_verified_scam),
    ...(currentUserId !== undefined
      ? { canManage: canMutateScamRecord(row, currentUserId) }
      : {}),
  };
}

function mapSeriesType(
  kind: ReturnType<typeof analyzePhoneFormatAndSeries>["kind"]
): string {
  if (kind === "140-promo") return "140-promo-series";
  if (kind === "1600-financial") return "1600-financial-series";
  if (kind === "international") return "international-voip";
  return "10-digit-mobile";
}

function validateMutablePhone(rawPhone: string):
  | {
      ok: true;
      canonical: string;
      series: ReturnType<typeof analyzePhoneFormatAndSeries>;
    }
  | { ok: false; error: string } {
  const series = analyzePhoneFormatAndSeries(rawPhone);
  if (!series.digitsOnly || series.digitsOnly.length < 6) {
    return {
      ok: false,
      error: "Enter a valid phone number (at least 6 digits).",
    };
  }
  if (series.kind === "1930-helpline") {
    return {
      ok: false,
      error: "Official Indian emergency helplines cannot be reported as scam.",
    };
  }
  const canonical =
    series.kind === "10-digit-mobile"
      ? series.normalizedDisplay
      : series.e164Candidate || rawPhone.trim();

  return { ok: true, canonical, series };
}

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

    const queryResult = await supabase
      .from("scam_numbers")
      .select(
        "id, phone_number, category, series_type, risk_level, report_count, notes, is_verified_scam, created_by, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(50);

    let rows: ScamRow[] = [];
    let queryError: { message: string } | null = null;

    if (queryResult.error && isMissingCreatedByColumn(queryResult.error)) {
      const legacyResult = await supabase
        .from("scam_numbers")
        .select(
          "id, phone_number, category, series_type, risk_level, report_count, notes, is_verified_scam, created_at"
        )
        .order("created_at", { ascending: false })
        .limit(50);
      queryError = legacyResult.error;
      rows = (legacyResult.data ?? []).map((row) => ({
        ...row,
        created_by: null,
      }));
    } else if (queryResult.error) {
      queryError = queryResult.error;
    } else {
      rows = queryResult.data ?? [];
    }

    if (queryError) {
      return NextResponse.json({ error: queryError.message }, { status: 500 });
    }

    return NextResponse.json({
      numbers: rows.map((row) => mapScamRow(row, user.id)),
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

    const body = (await request.json().catch(() => ({}))) as {
      phoneNumber?: string;
      category?: string;
      riskLevel?: string;
      notes?: string;
      isVerifiedScam?: boolean;
    };

    const rawPhone = body.phoneNumber?.trim() || "";
    const parsed = validateMutablePhone(rawPhone);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const { canonical, series } = parsed;
    const category =
      body.category?.trim().slice(0, 100) || "Community Reported Scam Caller";
    const notes =
      body.notes?.trim().slice(0, 280) ||
      "Reported by Dekh-Rekh family user after suspicious call interaction.";
    const fallbackRisk: RiskLevel =
      series.kind === "140-promo" ? "medium" : "high";
    const resolvedRisk = resolveUserReportedRiskLevel(
      body.riskLevel,
      fallbackRisk
    );
    if (!resolvedRisk.ok) {
      return NextResponse.json({ error: resolvedRisk.error }, { status: 400 });
    }

    const admin = createAdminClient();
    const candidates = buildPhoneMatchCandidates(rawPhone);

    const { data: existing } = await admin
      .from("scam_numbers")
      .select("*")
      .in("phone_number", candidates)
      .limit(1)
      .maybeSingle();

    if (existing) {
      // Do not allow arbitrary POST callers to overwrite metadata, downgrade risk,
      // or mark an existing global entry as verified.
      const nextCount = (existing.report_count ?? 1) + 1;
      const nextRiskLevel =
        nextCount >= 5
          ? "critical"
          : existing.risk_level === "low"
            ? "medium"
            : existing.risk_level;

      const { data: updated, error: updErr } = await admin
        .from("scam_numbers")
        .update({
          report_count: nextCount,
          risk_level: nextRiskLevel,
        })
        .eq("id", existing.id)
        .select("*")
        .single();

      if (updErr) {
        return NextResponse.json({ error: updErr.message }, { status: 500 });
      }
      return NextResponse.json({
        ok: true,
        record: mapScamRow(updated, user.id),
        incremented: true,
      });
    }

    const baseInsert = {
      phone_number: canonical,
      category,
      series_type: mapSeriesType(series.kind),
      risk_level: resolvedRisk.riskLevel,
      report_count: 1,
      notes,
      is_verified_scam: false,
    };

    let insertResult = await admin
      .from("scam_numbers")
      .insert({ ...baseInsert, created_by: user.id })
      .select("*")
      .single();

    if (insertResult.error && isMissingCreatedByColumn(insertResult.error)) {
      insertResult = await admin
        .from("scam_numbers")
        .insert(baseInsert)
        .select("*")
        .single();
    }

    if (insertResult.error) {
      return NextResponse.json(
        { error: insertResult.error.message },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        record: mapScamRow(insertResult.data, user.id),
        incremented: false,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}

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

    const body = (await request.json().catch(() => ({}))) as {
      id?: string;
      phoneNumber?: string;
      category?: string;
      riskLevel?: string;
      notes?: string;
    };

    const id = body.id?.trim() || "";
    if (!UUID_REGEX.test(id)) {
      return NextResponse.json(
        { error: "Valid record id is required." },
        { status: 400 }
      );
    }

    const updates: Record<string, unknown> = {};

    if (typeof body.phoneNumber === "string" && body.phoneNumber.trim()) {
      const parsed = validateMutablePhone(body.phoneNumber);
      if (!parsed.ok) {
        return NextResponse.json({ error: parsed.error }, { status: 400 });
      }
      updates.phone_number = parsed.canonical;
      updates.series_type = mapSeriesType(parsed.series.kind);
    }

    if (typeof body.category === "string" && body.category.trim()) {
      updates.category = body.category.trim().slice(0, 100);
    }

    if (body.riskLevel !== undefined) {
      const resolvedRisk = resolveUserReportedRiskLevel(body.riskLevel, "high");
      if (!resolvedRisk.ok) {
        return NextResponse.json({ error: resolvedRisk.error }, { status: 400 });
      }
      updates.risk_level = resolvedRisk.riskLevel;
    }

    if (typeof body.notes === "string") {
      updates.notes = body.notes.trim().slice(0, 280);
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { error: "No editable fields provided." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: existing, error: fetchErr } = await admin
      .from("scam_numbers")
      .select("id, created_by, is_verified_scam")
      .eq("id", id)
      .maybeSingle();

    if (fetchErr) {
      if (isMissingCreatedByColumn(fetchErr)) {
        return NextResponse.json(
          {
            error:
              "Editing directory entries is disabled until ownership migration 009 is applied.",
          },
          { status: 403 }
        );
      }
      return NextResponse.json({ error: fetchErr.message }, { status: 500 });
    }

    if (!existing) {
      return NextResponse.json({ error: "Record not found." }, { status: 404 });
    }

    if (!canMutateScamRecord(existing, user.id)) {
      return NextResponse.json(
        {
          error:
            "You can only edit unverified scam reports that you submitted.",
        },
        { status: 403 }
      );
    }

    const { data: updated, error } = await admin
      .from("scam_numbers")
      .update(updates)
      .eq("id", id)
      .eq("created_by", user.id)
      .eq("is_verified_scam", false)
      .select("*")
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!updated) {
      return NextResponse.json(
        {
          error:
            "You can only edit unverified scam reports that you submitted.",
        },
        { status: 403 }
      );
    }

    return NextResponse.json({
      ok: true,
      record: mapScamRow(updated, user.id),
    });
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

    let id = "";
    try {
      id = new URL(request.url).searchParams.get("id")?.trim() || "";
    } catch {
      // ignore URL error
    }
    if (!id) {
      const body = (await request.json().catch(() => ({}))) as { id?: string };
      id = body.id?.trim() || "";
    }

    if (!UUID_REGEX.test(id)) {
      return NextResponse.json(
        { error: "Valid record id is required." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: existing, error: fetchErr } = await admin
      .from("scam_numbers")
      .select("id, created_by, is_verified_scam")
      .eq("id", id)
      .maybeSingle();

    if (fetchErr) {
      if (isMissingCreatedByColumn(fetchErr)) {
        return NextResponse.json(
          {
            error:
              "Deleting directory entries is disabled until ownership migration 009 is applied.",
          },
          { status: 403 }
        );
      }
      return NextResponse.json({ error: fetchErr.message }, { status: 500 });
    }

    if (!existing) {
      return NextResponse.json({ error: "Record not found." }, { status: 404 });
    }

    if (!canMutateScamRecord(existing, user.id)) {
      return NextResponse.json(
        {
          error:
            "You can only delete unverified scam reports that you submitted.",
        },
        { status: 403 }
      );
    }

    const { error } = await admin
      .from("scam_numbers")
      .delete()
      .eq("id", id)
      .eq("created_by", user.id)
      .eq("is_verified_scam", false);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, deletedId: id });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
