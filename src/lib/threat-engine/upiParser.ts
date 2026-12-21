import type { UpiDetails } from "@/lib/threat-engine/types";

const UPI_URI_REGEX = /upi:\/\/pay\?[^\s<>"')\]}]+/gi;

const LURE_KEYWORDS = [
  "cashback",
  "reward",
  "prize",
  "winner",
  "lottery",
  "refund",
  "claim",
  "bonus",
  "kyc",
  "verify",
  "kbc",
];

const OFFICIAL_IMPERSONATION_WORDS = [
  "rbi",
  "electricity",
  "msedcl",
  "bescom",
  "police",
  "cbi",
  "trai",
  "customs",
  "support desk",
  "customer care",
  "reward",
  "refund",
  "cashback",
];

export function parseUpiLinks(input: string): UpiDetails[] {
  const results: UpiDetails[] = [];
  const matches = input.match(UPI_URI_REGEX) ?? [];

  for (const raw of matches) {
    try {
      const queryPart = raw.split("?")[1] ?? "";
      const params = new URLSearchParams(queryPart);
      const pa = params.get("pa")?.trim() || undefined;
      const pn = params.get("pn")?.trim() || undefined;
      const am = params.get("am")?.trim() || undefined;
      const cu = params.get("cu")?.trim() || undefined;
      const tn = params.get("tn")?.trim() || undefined;
      const mc = params.get("mc")?.trim() || undefined;

      const flags: string[] = [];
      let riskBoost = 0;

      if (cu && cu.toUpperCase() !== "INR") {
        flags.push(`Non-INR UPI currency (${cu})`);
        riskBoost += 35;
      }

      const amountNum = am ? Number.parseFloat(am) : NaN;
      const combinedNote = `${pn ?? ""} ${tn ?? ""} ${pa ?? ""} ${input}`.toLowerCase();
      const hasLureContext = LURE_KEYWORDS.some((kw) =>
        combinedNote.includes(kw)
      );

      if (Number.isFinite(amountNum) && amountNum > 0) {
        flags.push(`Pre-filled debit amount: ₹${amountNum.toLocaleString("en-IN")}`);
        riskBoost += 18;
        if (hasLureContext) {
          flags.push(
            "Cashback/reward/refund lure paired with pre-filled debit amount (entering PIN deducts money)"
          );
          riskBoost += 45;
        }
      } else if (hasLureContext) {
        flags.push("UPI payment request paired with reward/cashback/KYC wording");
        riskBoost += 30;
      }

      if (pa) {
        const lowerPa = pa.toLowerCase();
        const isPersonalHandle =
          /@(okaxis|oksbi|okhdfcbank|okicici|ybl|ibl|axl|paytm)\b/.test(lowerPa);
        const claimsOfficial = OFFICIAL_IMPERSONATION_WORDS.some((word) =>
          `${pn ?? ""} ${tn ?? ""}`.toLowerCase().includes(word)
        );
        if (isPersonalHandle && claimsOfficial) {
          flags.push(
            `Personal UPI handle (${pa}) impersonating official/reward desk`
          );
          riskBoost += 28;
        }
      }

      results.push({
        raw,
        pa,
        pn,
        am,
        cu,
        tn,
        mc,
        flags,
        riskBoost: Math.min(85, riskBoost),
      });
    } catch {
      // Ignore malformed UPI URI fragments safely
    }
  }

  return results;
}
