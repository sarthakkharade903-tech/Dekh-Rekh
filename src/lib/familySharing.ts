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

export type FamilySharingState =
  | "sharing_active"
  | "sharing_paused"
  | "no_family_linked";

export function getFamilySharingState(
  members: Array<Pick<FamilyMember, "isSelf" | "status" | "iShareWithThem">>
): FamilySharingState {
  const activeLinks = members.filter((m) => !m.isSelf && m.status === "active");
  if (activeLinks.length === 0) return "no_family_linked";
  return activeLinks.some((m) => m.iShareWithThem)
    ? "sharing_active"
    : "sharing_paused";
}

export function buildShareResultToast(params: {
  sharingState: FamilySharingState;
  pushSummary?: {
    sent?: number;
    ownerSent?: number;
    familySent?: number;
    familyRecipientsCount?: number;
  };
}): string {
  const { sharingState, pushSummary } = params;
  const familyRecipients = pushSummary?.familyRecipientsCount ?? 0;
  const familySent = pushSummary?.familySent ?? 0;
  const ownerSent = pushSummary?.ownerSent ?? 0;
  const ownSuffix =
    ownerSent > 0
      ? `; ${ownerSent} pop-up${ownerSent === 1 ? "" : "s"} sent to your own device${ownerSent === 1 ? "" : "s"}`
      : "";

  if (familySent > 0) {
    return `Shared with family (${familySent} family alert pop-up${familySent === 1 ? "" : "s"} sent).`;
  }
  if (familyRecipients > 0 || sharingState === "sharing_active") {
    return `Shared in your Family Circle feed (0 family pop-ups delivered${ownSuffix}).`;
  }
  if (sharingState === "sharing_paused") {
    return `Saved to your timeline only (sharing is paused${ownSuffix}).`;
  }
  return `Saved to your timeline only (no family linked${ownSuffix}).`;
}

export const SHARED_WITH_FAMILY_BADGE: LocalizedText = {
  en: "Saved & Shared With Family Circle",
  hi: "सहेजा गया व परिवार के साथ साझा",
  mr: "जतन केले व कुटुंबासोबत शेअर केले",
};

export const SAVED_SHARING_PAUSED_BADGE: LocalizedText = {
  en: "Saved to Your Timeline (Family Sharing Paused)",
  hi: "आपकी टाइमलाइन में सहेजा गया (परिवार साझाकरण रुका है)",
  mr: "तुमच्या टाइमलाइनमध्ये जतन केले (कुटुंब शेअरिंग थांबवले आहे)",
};

export const SAVED_WITHOUT_FAMILY_BADGE: LocalizedText = {
  en: "Saved to Your Timeline (No Active Family Linked)",
  hi: "आपकी टाइमलाइन में सहेजा गया (कोई सक्रिय परिवार जुड़ा नहीं)",
  mr: "तुमच्या टाइमलाइनमध्ये जतन केले (कोणतेही सक्रिय कुटुंब जोडलेले नाही)",
};

export const SAVED_ONLY_PAUSED_BTN: LocalizedText = {
  en: "Saved Only (Sharing Paused)",
  hi: "केवल सहेजा गया (साझाकरण रुका)",
  mr: "फक्त जतन केले (शेअरिंग थांबवले)",
};

export const SAVED_ONLY_NO_FAMILY_BTN: LocalizedText = {
  en: "Saved Only (No Family Linked)",
  hi: "केवल सहेजा गया (परिवार जुड़ा नहीं)",
  mr: "फक्त जतन केले (कुटुंब जोडलेले नाही)",
};
