import type {
  LocalizedText,
  RiskLevel,
  ScamNumberRecord,
  ThreatIndicators,
  ThreatSource,
  VaultAttachment,
} from "@/types/unityvault";

export type { ThreatSource };

export interface MediaAttachment {
  mimeType: string;
  dataBase64: string;
  fileName?: string;
}

export interface AnalyzeRequestInput {
  userId: string;
  source: ThreatSource;
  text?: string;
  senderLabel?: string;
  replyToLabel?: string;
  emailAuthHeader?: string;
  attachmentNames?: string[];
  allowExternalEmailIntel?: boolean;
  suppressPush?: boolean;
  phoneNumber?: string;
  qrString?: string;
  subject?: string;
  attachments?: MediaAttachment[];
  bypassCache?: boolean;
  saveSafeScan?: boolean;
  barePhoneCheck?: boolean;
}

export interface UpiDetails {
  raw: string;
  pa?: string;
  pn?: string;
  am?: string;
  cu?: string;
  tn?: string;
  mc?: string;
  flags: string[];
  riskBoost: number;
}

export type PhoneSeriesType =
  | "140-promo"
  | "1600-financial"
  | "1800-tollfree"
  | "10-digit-mobile"
  | "international"
  | "unknown";

export interface ExtractedEntities {
  urls: string[];
  domains: string[];
  phoneNumbers: string[];
  phoneDigitsLast10: string[];
  seriesFlags: PhoneSeriesType[];
  upiLinks: UpiDetails[];
  apkNames: string[];
  remoteApps: string[];
}

export interface RuleHit {
  id: string;
  points: number;
  floor?: number;
  category: LocalizedText;
  signal: LocalizedText;
}

export interface RuleEngineResult {
  ruleScore: number;
  hardFloor: number;
  hits: RuleHit[];
  likelyBenignBankOtp: boolean;
  promptInjectionDetected: boolean;
  primaryCategory: LocalizedText;
}

export interface UrlIntelCheck {
  originalUrl: string;
  finalUrl: string;
  unrolled: boolean;
  safeBrowsingHit?: string;
  webRiskHit?: string;
  urlhausHit?: string;
  virusTotalMalicious?: number;
  isMalicious: boolean;
}

export interface PhoneIntelSummary {
  phoneNumber: string;
  valid?: boolean;
  lineType?: string;
  carrier?: string;
  location?: string;
  riskLevel?: string;
  fromCache?: boolean;
  provider: string;
}

export interface EmailDomainIntelSummary {
  emailAddress?: string;
  domain: string;
  hasMxRecords: boolean;
  isDisposable?: boolean;
  isFreeEmail?: boolean;
  riskStatus?: string;
  fromCache?: boolean;
  provider: string;
}

export interface ThreatIntelResult {
  urlChecks: UrlIntelCheck[];
  scamNumberMatch: ScamNumberRecord | null;
  phoneIntel?: PhoneIntelSummary | null;
  emailDomainIntel?: EmailDomainIntelSummary | null;
  intelScore: number;
  hardFloor: number;
  signals: LocalizedText[];
  providersChecked: string[];
}

export interface LocalizedStringList {
  en: string[];
  hi: string[];
  mr: string[];
}

export interface Stage4Verdict {
  aiScore: number;
  verdict: "safe" | "suspicious" | "scam" | "unknown";
  decodedQrPayload?: string;
  contentSummary?: string;
  title: LocalizedText;
  scamCategory: LocalizedText;
  ruleSignals: LocalizedText[];
  explanation: LocalizedText;
  recommendedActions: LocalizedText[];
  followUpQuestions: LocalizedStringList;
  usedFallback: boolean;
  provider:
    | "gemini-3.5-flash-lite"
    | "gemini-3.1-flash-lite"
    | "gemini-3.5-flash"
    | "deterministic-fallback"
    | "local-prefilter"
    | "whitelist";
}

export type PipelineDecision =
  | "whitelist_safe"
  | "local_benign_skipped_ai"
  | "analyzed_safe"
  | "analyzed_unknown"
  | "flagged_threat";

export interface StageTraceItem {
  stage: number;
  name: string;
  status: "passed" | "flagged" | "skipped" | "bypassed";
  detail: string;
}

export interface AnalysisPipelineResult {
  decision: PipelineDecision;
  savedToDatabase: boolean;
  threatId: string | null;
  isPrivate?: boolean;
  isUnknownCaller?: boolean;
  cached: boolean;
  riskScore: number;
  riskLevel: RiskLevel;
  source: ThreatSource;
  redactedSnippet: string;
  aiContextSummary?: string;
  vaultAttachments?: VaultAttachment[];
  title: LocalizedText;
  scamCategory: LocalizedText;
  ruleSignals: LocalizedText[];
  explanation: LocalizedText;
  recommendedActions: LocalizedText[];
  followUpQuestions: LocalizedStringList;
  decodedQrPayload?: string;
  indicators: ThreatIndicators;
  upiDetails: UpiDetails | null;
  intelSummary: {
    providersChecked: string[];
    maliciousUrlCount: number;
    matchedScamNumber: string | null;
    urlChecks: UrlIntelCheck[];
    phoneIntel?: PhoneIntelSummary | null;
    emailDomainIntel?: EmailDomainIntelSummary | null;
  };
  aiProvider: Stage4Verdict["provider"];
  stages: StageTraceItem[];
}
