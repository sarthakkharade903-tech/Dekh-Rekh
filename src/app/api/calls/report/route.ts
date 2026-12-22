import { NextResponse } from "next/server";
import { analyzePhoneFormatAndSeries } from "@/lib/phoneSeries";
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
      .from("scam_numbers")
      .select(
        "id, phone_number, category, series_type, risk_level, report_count, notes, is_verified_scam, created_at"
      )
      .order("report_count", { ascending: false })
      .limit(20);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      numbers: (data ?? []).map((row) => ({
        id: row.id,
        phoneNumber: row.phone_number,
        category: row.category,
        seriesType: row.series_type,
        riskLevel: row.risk_level,
        reportCount: row.report_count,
        notes: row.notes,
        isVerifiedScam: row.is_verified_scam,
      })),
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
      notes?: string;
    };

    const rawPhone = body.phoneNumber?.trim() || "";
    const series = analyzePhoneFormatAndSeries(rawPhone);
    if (!series.digitsOnly || series.digitsOnly.length < 6) {
      return NextResponse.json(
        { error: "Enter a valid phone number (at least 6 digits)." },
        { status: 400 }
      );
    }

    if (series.kind === "1930-helpline") {
      return NextResponse.json(
        { error: "Official Indian emergency helplines cannot be reported as scam." },
        { status: 400 }
      );
    }

    const canonical =
      series.kind === "10-digit-mobile"
        ? series.normalizedDisplay
        : series.e164Candidate || rawPhone;

    const category =
      body.category?.trim().slice(0, 100) || "Community Reported Scam Caller";
    const notes =
      body.notes?.trim().slice(0, 280) ||
      "Reported by Dekh-Rekh family user after suspicious call interaction.";

    const admin = createAdminClient();
    const last10 =
      series.digitsOnly.length >= 10 ? series.digitsOnly.slice(-10) : null;
    const candidates = Array.from(
      new Set([
        canonical,
        rawPhone,
        ...(last10
          ? [last10, `+91${last10}`, `+91 ${last10.slice(0, 5)} ${last10.slice(5)}`]
          : []),
      ])
    );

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
          report_count: nextCount,
          is_verified_scam: existing.is_verified_scam || nextCount >= 3,
          risk_level:
            nextCount >= 5
              ? "critical"
              : existing.risk_level === "low"
                ? "medium"
                : existing.risk_level,
          notes:
            body.notes?.trim() && existing.notes !== body.notes.trim()
              ? existing.notes
              : existing.notes,
        })
        .eq("id", existing.id)
        .select("*")
        .single();

      if (updErr) {
        return NextResponse.json({ error: updErr.message }, { status: 500 });
      }
      return NextResponse.json({ ok: true, record: updated, incremented: true });
    }

    const mappedSeriesType =
      series.kind === "140-promo"
        ? "140-promo-series"
        : series.kind === "1600-financial"
          ? "1600-financial-series"
          : series.kind === "international"
            ? "international-voip"
            : "10-digit-mobile";

    const { data: inserted, error: insErr } = await admin
      .from("scam_numbers")
      .insert({
        phone_number: canonical,
        category,
        series_type: mappedSeriesType,
        risk_level: series.kind === "140-promo" ? "medium" : "high",
        report_count: 1,
        notes,
        is_verified_scam: false,
      })
      .select("*")
      .single();

    if (insErr) {
      return NextResponse.json({ error: insErr.message }, { status: 500 });
    }

    return NextResponse.json(
      { ok: true, record: inserted, incremented: false },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
