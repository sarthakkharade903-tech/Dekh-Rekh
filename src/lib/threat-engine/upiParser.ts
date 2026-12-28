import type { UpiDetails } from "@/lib/threat-engine/types";
import { getRawUpiQueryParam, parseUpiAmount } from "@/lib/upiPreview";

const UPI_URI_REGEX = /upi:\/\/(pay|mandate|collect)\?[^\s<>"')\]}]+/gi;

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

const FAKE_DESK_WORDS = [
  "support",
  "helpline",
  "refund",
  "care",
  "customer",
  "cashback",
  "prize",
  "kyc",
  "verify",
  "officer",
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
      const am = getRawUpiQueryParam(queryPart, "am");
      const cu = params.get("cu")?.trim() || undefined;
      const tn = params.get("tn")?.trim() || undefined;
      const mc = params.get("mc")?.trim() || undefined;

      const flags: string[] = [];
      let riskBoost = 0;

      const schemeMatch = raw.match(/^upi:\/\/(pay|mandate|collect)\?/i);
      const upiAction = schemeMatch?.[1]?.toLowerCase() ?? "pay";

      if (upiAction === "mandate") {
        flags.push(
          "UPI AutoPay MANDATE trap — approving authorizes recurring automatic debits from your account"
        );
        riskBoost += 58;
      } else if (upiAction === "collect") {
        flags.push(
          "UPI Collect request — entering PIN sends money OUT instead of receiving funds"
        );
        riskBoost += 38;
      }

      if (cu && cu.toUpperCase() !== "INR") {
        flags.push(`Non-INR UPI currency (${cu.trim().toUpperCase()})`);
        riskBoost += 35;
      }

      const parsedAmount = parseUpiAmount(am, cu);
      const amountDisplay =
        parsedAmount.formatted ??
        `${parsedAmount.currency} ${parsedAmount.rawAmount ?? ""}`.trim();
      const combinedNote = `${pn ?? ""} ${tn ?? ""} ${pa ?? ""} ${input}`.toLowerCase();
      const hasLureContext = LURE_KEYWORDS.some((kw) =>
        combinedNote.includes(kw)
      );
      const hasFakeDeskInPayee = FAKE_DESK_WORDS.some((w) =>
        `${pn ?? ""} ${pa ?? ""}`.toLowerCase().includes(w)
      );

      if (hasFakeDeskInPayee) {
        flags.push(
          `Payee name/handle (${pn || pa}) uses fake support, refund, or verification wording`
        );
        riskBoost += 26;
      }

      if (parsedAmount.status === "invalid") {
        flags.push(
          `Invalid or malformed UPI amount ("${parsedAmount.rawAmount}") — cannot verify debit; do NOT approve payment`
        );
        riskBoost += 35;
      } else if (
        parsedAmount.status === "zero" &&
        (upiAction === "mandate" || hasLureContext)
      ) {
        flags.push(
          `Zero-amount (${amountDisplay}) verification / mandate check — commonly abused to authorize AutoPay mandates`
        );
        riskBoost += 28;
      } else if (parsedAmount.status === "positive" && parsedAmount.value !== null) {
        flags.push(`Pre-filled debit amount: ${amountDisplay}`);
        if (parsedAmount.isInr) {
          riskBoost += parsedAmount.value >= 5000 ? 34 : 18;
          if (parsedAmount.value >= 5000) {
            flags.push(
              `High-value pre-filled UPI request (${amountDisplay}) — verify before entering PIN`
            );
          }
        } else {
          riskBoost += 25;
          flags.push(
            `Foreign-currency pre-filled request (${amountDisplay}) — verify currency and amount carefully before entering PIN`
          );
        }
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
