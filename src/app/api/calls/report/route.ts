import { NextResponse } from "next/server";
import {
  analyzePhoneFormatAndSeries,
  buildPhoneMatchCandidates,
} from "@/lib/phoneSeries";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { RiskLevel, ScamNumberRecord } from "@/types/unityvault";

const ALLOWED_RISK_LEVELS = new Set<RiskLevel>([
  "low",
  "medium",
  "high",
  "critical",
]);

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function mapScamRow(row: {
  id: string;
  phone_number: string;
  category: string;
  series_type: string;
  risk_level: string;
  report_count: number;
  notes: string;
  is_verified_scam: boolean;
}): ScamNumberRecord {
  return {
    id: row.id,
    phoneNumber: row.phone_number,
    category: row.category,
    seriesType: row.series_type,
    riskLevel: (ALLOWED_RISK_LEVELS.has(row.risk_level as RiskLevel)
      ? row.risk_level
      : "high") as RiskLevel,
    reportCount: row.report_count,
    notes: row.notes,
    isVerifiedScam: Boolean(row.is_verified_scam),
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

    const { data, error } = await supabase
      .from("scam_numbers")
      .select(
        "id, phone_number, category, series_type, risk_level, report_count, notes, is_verified_scam, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      numbers: (data ?? []).map(mapScamRow),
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
    const requestedRisk =
      body.riskLevel && ALLOWED_RISK_LEVELS.has(body.riskLevel as RiskLevel)
        ? (body.riskLevel as RiskLevel)
        : series.kind === "140-promo"
          ? "medium"
          : "high";

    const admin = createAdminClient();
    const candidates = buildPhoneMatchCandidates(rawPhone);

    const { data: existing } = await admin
      .from("scam_numbers")
      .select("*")
      .in("phone_number", candidates)
      .limit(1)
      .maybeSingle();

    if (existing) {
      const nextCount = (existing.report_count ?? 1) + 1;
      const { data: updated, error: updErr } = await admin
        .from("scam_numbers")
        .update({
          category: body.category?.trim() ? category : existing.category,
          report_count: nextCount,
          is_verified_scam:
            typeof body.isVerifiedScam === "boolean"
              ? body.isVerifiedScam
              : existing.is_verified_scam || nextCount >= 3,
          risk_level:
            body.riskLevel && ALLOWED_RISK_LEVELS.has(body.riskLevel as RiskLevel)
              ? requestedRisk
              : nextCount >= 5
                ? "critical"
                : existing.risk_level === "low"
                  ? "medium"
                  : existing.risk_level,
          notes: body.notes?.trim() ? notes : existing.notes,
        })
        .eq("id", existing.id)
        .select("*")
        .single();

      if (updErr) {
        return NextResponse.json({ error: updErr.message }, { status: 500 });
      }
      return NextResponse.json({
        ok: true,
        record: mapScamRow(updated),
        incremented: true,
      });
    }

    const { data: inserted, error: insErr } = await admin
      .from("scam_numbers")
      .insert({
        phone_number: canonical,
        category,
        series_type: mapSeriesType(series.kind),
        risk_level: requestedRisk,
        report_count: 1,
        notes,
        is_verified_scam: Boolean(body.isVerifiedScam),
      })
      .select("*")
      .single();

    if (insErr) {
      return NextResponse.json({ error: insErr.message }, { status: 500 });
    }

    return NextResponse.json(
      { ok: true, record: mapScamRow(inserted), incremented: false },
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
      isVerifiedScam?: boolean;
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

    if (
      typeof body.riskLevel === "string" &&
      ALLOWED_RISK_LEVELS.has(body.riskLevel as RiskLevel)
    ) {
      updates.risk_level = body.riskLevel;
    }

    if (typeof body.notes === "string") {
      updates.notes = body.notes.trim().slice(0, 280);
    }

    if (typeof body.isVerifiedScam === "boolean") {
      updates.is_verified_scam = body.isVerifiedScam;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { error: "No editable fields provided." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: updated, error } = await admin
      .from("scam_numbers")
      .update(updates)
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, record: mapScamRow(updated) });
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
    const { error } = await admin.from("scam_numbers").delete().eq("id", id);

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
