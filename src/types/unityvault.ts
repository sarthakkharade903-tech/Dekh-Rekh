export type Language = "en" | "hi" | "mr";

export type ThreatSource = "message" | "call" | "email" | "qr";

export type ModuleSlug =
  | "message-guard"
  | "call-intelligence"
  | "email-monitoring"
  | "qr-guard";

export type RiskLevel = "low" | "medium" | "high" | "critical";

export type ThreatStatus =
  | "open"
  | "family_acknowledged"
  | "marked_safe"
  | "confirmed_scam";

export interface LocalizedText {
  en: string;
  hi: string;
  mr: string;
}

export interface FamilyMember {
  id: string;
  name: string;
  relation: LocalizedText;
  email: string;
  isSelf?: boolean;
  consentActive: boolean;
}

export interface ThreatIndicators {
  senderLabel?: string;
  urls?: string[];
  phoneNumber?: string;
  upiAddress?: string;
  upiPayeeName?: string;
  upiAmount?: string;
  attachmentName?: string;
}

export interface ThreatEvent {
  id: string;
  memberId: string;
  memberName: string;
  source: ThreatSource;
  title: LocalizedText;
  flaggedSnippet: string;
  riskScore: number;
  riskLevel: RiskLevel;
  scamCategory: LocalizedText;
  ruleSignals: LocalizedText[];
  explanation: LocalizedText;
  recommendedActions: LocalizedText[];
  indicators: ThreatIndicators;
  status: ThreatStatus;
  familyNote?: string;
  detectedAtLabel: LocalizedText;
}

export interface TrustedEntity {
  id: string;
  entityType: "sender" | "phone" | "domain" | "upi_id";
  value: string;
  label: string;
  addedBy: string;
}

export interface ModuleMeta {
  slug: ModuleSlug;
  source: ThreatSource;
  title: LocalizedText;
  subtitle: LocalizedText;
  badgeText: LocalizedText;
  techSummary: LocalizedText;
}
