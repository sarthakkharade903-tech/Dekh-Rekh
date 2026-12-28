import type { FamilyMember, LocalizedText } from "@/types/unityvault";

/**
 * Returns true only when at least one other family member has an active link
 * AND the current user is actively sharing alerts with them.
 */
export function hasActiveFamilyRecipients(
  members: Array<Pick<FamilyMember, "isSelf" | "status" | "iShareWithThem">>
): boolean {
  return members.some(
    (m) => !m.isSelf && m.status === "active" && m.iShareWithThem
  );
}

export const SHARED_WITH_FAMILY_BADGE: LocalizedText = {
  en: "Saved & Shared With Family Circle",
  hi: "सहेजा गया व परिवार के साथ साझा",
  mr: "जतन केले व कुटुंबासोबत शेअर केले",
};

export const SAVED_WITHOUT_FAMILY_BADGE: LocalizedText = {
  en: "Saved to Your Timeline (No Active Family Linked)",
  hi: "आपकी टाइमलाइन में सहेजा गया (कोई सक्रिय परिवार जुड़ा नहीं)",
  mr: "तुमच्या टाइमलाइनमध्ये जतन केले (कोणतेही सक्रिय कुटुंब जोडलेले नाही)",
};

export const SAVED_ONLY_NO_FAMILY_BTN: LocalizedText = {
  en: "Saved Only (No Family Linked)",
  hi: "केवल सहेजा गया (परिवार जुड़ा नहीं)",
  mr: "फक्त जतन केले (कुटुंब जोडलेले नाही)",
};
