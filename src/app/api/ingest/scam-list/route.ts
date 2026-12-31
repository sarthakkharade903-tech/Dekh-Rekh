import { NextResponse } from "next/server";
import { authenticateDeviceToken } from "@/lib/deviceIngestAuth";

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

    const { admin } = auth.context;
    const { data, error } = await admin
      .from("scam_numbers")
      .select(
        "phone_number, category, series_type, risk_level, report_count, is_verified_scam"
      )
      .order("report_count", { ascending: false })
      .limit(500);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const numbers = (data ?? []).map((row) => ({
      phoneNumber: row.phone_number,
      digitsOnly: String(row.phone_number ?? "").replace(/\D/g, ""),
      category: row.category,
      seriesType: row.series_type,
      riskLevel: row.risk_level,
      reportCount: row.report_count,
      isVerifiedScam: Boolean(row.is_verified_scam),
    }));

    return NextResponse.json({
      ok: true,
      updatedAt: new Date().toISOString(),
      count: numbers.length,
      numbers,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to fetch scam list",
      },
      { status: 500 }
    );
  }
}
