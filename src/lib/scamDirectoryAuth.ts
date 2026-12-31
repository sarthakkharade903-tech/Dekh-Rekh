import type { RiskLevel } from "@/types/unityvault";

export const ALLOWED_SCAM_RISK_LEVELS = new Set<RiskLevel>([
  "low",
  "medium",
  "high",
  "critical",
]);

/**
 * Normal users may classify an unverified single report as low/medium/high.
 * `critical` is reserved for verified records or entries with 5+ reports.
 */
export function resolveUserReportedRiskLevel(
  rawRiskLevel: unknown,
  fallbackRisk: RiskLevel
): { ok: true; riskLevel: RiskLevel } | { ok: false; error: string } {
  if (rawRiskLevel === undefined || rawRiskLevel === null || rawRiskLevel === "") {
    return { ok: true, riskLevel: fallbackRisk };
  }
  if (
    typeof rawRiskLevel !== "string" ||
    !ALLOWED_SCAM_RISK_LEVELS.has(rawRiskLevel as RiskLevel)
  ) {
    return {
      ok: false,
      error: "Invalid risk level. Use low, medium, high, or critical.",
    };
  }
  const normalized = rawRiskLevel as RiskLevel;
  return {
    ok: true,
    riskLevel: normalized === "critical" ? "high" : normalized,
  };
}

export function isMissingCreatedByColumn(
  error: { code?: string; message?: string } | null | undefined
): boolean {
  if (!error) return false;
  if (error.code === "42703" || error.code === "PGRST204") return true;
  const msg = (error.message ?? "").toLowerCase();
  return (
    msg.includes("created_by") &&
    (msg.includes("does not exist") || msg.includes("schema cache"))
  );
}

/**
 * Fail-closed ownership check for mutating global `scam_numbers` rows:
 * only the original reporter may edit/delete their own unverified report.
 */
export function canMutateScamRecord(
  record: { created_by?: string | null; is_verified_scam?: boolean | null },
  userId: string
): boolean {
  if (!userId) return false;
  if (record.is_verified_scam) return false;
  return Boolean(record.created_by) && record.created_by === userId;
}
