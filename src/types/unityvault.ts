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

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  preferredLang: Language;
}

export interface FamilyMember {
  id: string; // user_id (or linkId if pending outgoing)
  linkId?: string;
  name: string;
  relation: string; // label shown to current viewer
  protectorRelation?: string; // how requester appears to protected member
  email: string;
  phone?: string;
  isSelf: boolean;
  isRequester?: boolean;
  consentActive: boolean; // whether THIS member shares their alerts WITH viewer
  iShareWithThem: boolean; // whether VIEWER shares their alerts WITH this member
  status: "active" | "pending";
  inviteCode?: string;
}

export interface PendingIncomingInvite {
  linkId: string;
  requesterId: string;
  requesterName: string;
  requesterEmail: string;
  relationLabel: string;
  requesterRelation: string;
  inviteCode: string;
  createdAt: string;
}

export interface DeviceToken {
  id: string;
  pairingCode: string;
  deviceLabel: string;
  platform: "android" | "web";
  isActive: boolean;
  lastSeenAt: string | null;
  createdAt: string;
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

export interface VaultAttachment {
  storagePath: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  signedUrl?: string | null;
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
  attachments?: VaultAttachment[];
  aiContextSummary?: string;
  isPrivate?: boolean;
  status: ThreatStatus;
  familyNote?: string | null;
  createdAt: string;
}

export interface TrustedEntity {
  id: string;
  userId: string;
  entityType: "sender" | "phone" | "domain" | "upi_id";
  value: string;
  label: string;
  addedBy: string;
}

export interface ScamNumberRecord {
  id: string;
  phoneNumber: string;
  category: string;
  seriesType: string;
  riskLevel: RiskLevel;
  reportCount: number;
  notes: string;
  isVerifiedScam: boolean;
  canManage?: boolean;
}

export interface ModuleMeta {
  slug: ModuleSlug;
  source: ThreatSource;
  title: LocalizedText;
  subtitle: LocalizedText;
  badgeText: LocalizedText;
  techSummary: LocalizedText;
}
