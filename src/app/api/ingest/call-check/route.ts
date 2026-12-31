import { NextResponse } from "next/server";
import { authenticateDeviceToken } from "@/lib/deviceIngestAuth";
import {
  analyzePhoneFormatAndSeries,
  buildPhoneMatchCandidates,
} from "@/lib/phoneSeries";

export async function GET(request: Request) {
  try {
    const auth = await authenticateDeviceToken(request);
    if (!auth.ok) {
      return NextResponse.json(
        { error: auth.error },
        {
          status: auth.status,
          headers: auth.retryAfterSeconds
            ? { "Retry-After": String(auth.retryAfterSeconds) }
            : undefined,
        }
      );
    }

    let rawPhone = "";
    try {
      rawPhone = new URL(request.url).searchParams.get("phone")?.trim() || "";
    } catch {
      rawPhone = "";
    }

    const digits = rawPhone.replace(/\D/g, "");
    if (!rawPhone || digits.length < 6) {
      return NextResponse.json(
        { error: "Valid phone query parameter is required." },
        { status: 400 }
      );
    }

    const { admin, userId } = auth.context;
    const last10 = digits.length >= 10 ? digits.slice(-10) : digits;

    // Respect user's personal / family phone whitelist first
    const { data: trustedPhones } = await admin
      .from("trusted_entities")
      .select("entity_value")
      .eq("user_id", userId)
      .eq("entity_type", "phone");

    const isWhitelisted = (trustedPhones ?? []).some((row) => {
      const rowDigits = String(row.entity_value ?? "").replace(/\D/g, "");
      const rowLast10 =
        rowDigits.length >= 10 ? rowDigits.slice(-10) : rowDigits;
      return Boolean(
        rowDigits && (rowDigits === digits || (last10.length === 10 && rowLast10 === last10))
      );
    });

    if (isWhitelisted) {
      return NextResponse.json({
        ok: true,
        whitelisted: true,
        matched: false,
        match: null,
      });
    }

    const candidates = buildPhoneMatchCandidates(rawPhone);
    const { data: scamRows, error } = await admin
      .from("scam_numbers")
      .select(
        "phone_number, category, series_type, risk_level, report_count, is_verified_scam"
      )
      .in("phone_number", candidates)
      .order("report_count", { ascending: false })
      .limit(1);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const hit = scamRows?.[0];
    if (hit) {
      return NextResponse.json({
        ok: true,
        whitelisted: false,
        matched: true,
        match: {
          phoneNumber: hit.phone_number,
          digitsOnly: String(hit.phone_number ?? "").replace(/\D/g, ""),
          category: hit.category,
          seriesType: hit.series_type,
          riskLevel: hit.risk_level,
          reportCount: hit.report_count,
          isVerifiedScam: Boolean(hit.is_verified_scam),
        },
      });
    }

    const series = analyzePhoneFormatAndSeries(rawPhone);
    return NextResponse.json({
      ok: true,
      whitelisted: false,
      matched: false,
      seriesKind: series.kind,
      match: null,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to check incoming caller",
      },
      { status: 500 }
    );
  }
}
