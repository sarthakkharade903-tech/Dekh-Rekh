"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  buildShareResultToast,
  getFamilySharingState,
  hasActiveFamilyRecipients,
} from "@/lib/familySharing";
import { createClient } from "@/lib/supabase/client";
import type { AnalysisPipelineResult } from "@/lib/threat-engine/types";
import {
  getBrowserPushEndpoint,
  isWebPushSupportedInBrowser,
  subscribeBrowserToWebPush,
  unsubscribeBrowserWebPush,
} from "@/lib/webPushClient";
import type {
  DeviceToken,
  FamilyMember,
  Language,
  PendingIncomingInvite,
  ThreatEvent,
  ThreatSource,
  TrustedEntity,
  UserProfile,
} from "@/types/unityvault";

export interface AnalyzePayload {
  source: ThreatSource;
  text?: string;
  senderLabel?: string;
  replyToLabel?: string;
  emailAuthHeader?: string;
  allowExternalEmailIntel?: boolean;
  phoneNumber?: string;
  qrString?: string;
  subject?: string;
  files?: File[];
  bypassCache?: boolean;
  saveSafeScan?: boolean;
}

export interface HelplineContextData {
  threatId?: string | null;
  portalSource?: ThreatSource | "general";
  threatTitle?: string;
  threatSnippet?: string;
  isUnknownCaller?: boolean;
  initialQuestion?: string;
  preferredMode?: "call" | "chat";
  localizedFollowUps?: {
    en: string[];
    hi: string[];
    mr: string[];
  };
}

export interface InvitePreviewData {
  linkId: string;
  requesterId: string;
  requesterName: string;
  requesterEmail: string;
  relationLabel: string;
}

interface WorkspaceResponse {
  profile: UserProfile;
  members: FamilyMember[];
  pendingIncoming: PendingIncomingInvite[];
  threats: ThreatEvent[];
  trustedEntities: TrustedEntity[];
  deviceTokens: DeviceToken[];
  vaultSchemaPending?: boolean;
  pushInfo?: {
    vapidPublicKey: string | null;
    endpoints: string[];
    schemaPending: boolean;
  };
}

interface UnityVaultContextValue {
  loading: boolean;
  schemaPending: boolean;
  vaultSchemaPending: boolean;
  profile: UserProfile | null;
  language: Language;
  languageVersion: number;
  setLanguage: (lang: Language) => void;
  selectedMemberId: string;
  setSelectedMemberId: (id: string) => void;
  members: FamilyMember[];
  pendingIncoming: PendingIncomingInvite[];
  threats: ThreatEvent[];
  trustedEntities: TrustedEntity[];
  deviceTokens: DeviceToken[];
  selectedThreatId: string | null;
  openThreatDrawer: (threatId: string) => void;
  closeThreatDrawer: () => void;
  helplineOpen: boolean;
  helplineContext: HelplineContextData | null;
  openHelpline: (context?: HelplineContextData) => void;
  closeHelpline: () => void;
  refreshWorkspace: () => Promise<void>;
  analyzeThreat: (
    payload: AnalyzePayload
  ) => Promise<AnalysisPipelineResult | null>;
  shareThreatWithFamily: (
    result: AnalysisPipelineResult,
    userNote?: string
  ) => Promise<string | null>;
  acknowledgeThreat: (threatId: string, note?: string) => Promise<void>;
  markThreatSafe: (threatId: string) => Promise<void>;
  confirmThreatScam: (threatId: string) => Promise<void>;
  deleteThreat: (threatId: string) => Promise<boolean>;
  createFamilyInvite: (
    relationLabel: string,
    invitedEmail: string,
    requesterRelation?: string
  ) => Promise<boolean>;
  updateDisplayName: (fullName: string) => Promise<boolean>;
  updateProfilePhone: (phone: string) => Promise<boolean>;
  pushSupported: boolean;
  pushPermission: NotificationPermission | "unsupported";
  pushSubscribed: boolean;
  pushSchemaPending: boolean;
  enablePushAlerts: () => Promise<boolean>;
  disablePushAlerts: () => Promise<void>;
  sendTestPushPopup: () => Promise<void>;
  triggerEmergencySos: (payload: {
    incidentType: string;
    note?: string;
  }) => Promise<{ ok: boolean; threatId?: string; sentCount?: number }>;
  acceptFamilyInvite: (
    linkId: string,
    shareMyThreats: boolean
  ) => Promise<boolean>;
  toggleMySharing: (linkId: string, nextShare: boolean) => Promise<void>;
  declineIncomingInvite: (linkId: string) => Promise<void>;
  removeFamilyLink: (linkId: string) => Promise<void>;
  addTrustedEntity: (entity: {
    entityType?: TrustedEntity["entityType"];
    value: string;
    label: string;
  }) => Promise<void>;
  removeTrustedEntity: (id: string) => Promise<void>;
  generateDeviceToken: (deviceLabel?: string) => Promise<void>;
  deleteDeviceToken: (id: string) => Promise<void>;
  signOut: () => Promise<void>;
  toastMessage: string | null;
  dismissToast: () => void;
}

const UnityVaultContext = createContext<UnityVaultContextValue | null>(null);

const PUBLIC_AUTH_ROUTES = ["/login", "/signup", "/privacy"];

export function UnityVaultProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const isAuthPage = PUBLIC_AUTH_ROUTES.some((p) => pathname.startsWith(p));

  const [loading, setLoading] = useState(!isAuthPage);
  const [schemaPending, setSchemaPending] = useState(false);
  const [vaultSchemaPending, setVaultSchemaPending] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [language, setLanguageState] = useState<Language>("en");
  const [languageVersion, setLanguageVersion] = useState(0);
  const [selectedMemberId, setSelectedMemberId] = useState<string>("all");
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [pendingIncoming, setPendingIncoming] = useState<
    PendingIncomingInvite[]
  >([]);
  const [threats, setThreats] = useState<ThreatEvent[]>([]);
  const [trustedEntities, setTrustedEntities] = useState<TrustedEntity[]>([]);
  const [deviceTokens, setDeviceTokens] = useState<DeviceToken[]>([]);
  const [selectedThreatId, setSelectedThreatId] = useState<string | null>(null);
  const [helplineOpen, setHelplineOpen] = useState(false);
  const [helplineContext, setHelplineContext] =
    useState<HelplineContextData | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [pushSupported, setPushSupported] = useState(false);
  const [pushPermission, setPushPermission] = useState<
    NotificationPermission | "unsupported"
  >("unsupported");
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushSchemaPending, setPushSchemaPending] = useState(false);
  const [vapidPublicKey, setVapidPublicKey] = useState<string | null>(
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() || null
  );

  // Prevent duplicate parallel /api/workspace calls (StrictMode / Realtime echo)
  const inFlightWorkspaceRef = useRef<Promise<void> | null>(null);
  const lastLocalMutationAtRef = useRef<number>(0);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const syncPushStateFromEndpoints = useCallback(
    async (pushInfo?: WorkspaceResponse["pushInfo"]) => {
      const supported = isWebPushSupportedInBrowser();
      setPushSupported(supported);
      if (!supported) {
        setPushPermission("unsupported");
        setPushSubscribed(false);
        return;
      }
      setPushPermission(Notification.permission);
      if (pushInfo) {
        if (pushInfo.vapidPublicKey) setVapidPublicKey(pushInfo.vapidPublicKey);
        setPushSchemaPending(Boolean(pushInfo.schemaPending));
        const endpoint = await getBrowserPushEndpoint();
        setPushSubscribed(
          Boolean(endpoint && pushInfo.endpoints.includes(endpoint))
        );
      }
    },
    []
  );

  const refreshWorkspace = useCallback(async () => {
    if (inFlightWorkspaceRef.current) {
      return inFlightWorkspaceRef.current;
    }

    const promise = (async () => {
      try {
        const res = await fetch("/api/workspace", { cache: "no-store" });
        if (res.status === 401) {
          setProfile(null);
          setMembers([]);
          setThreats([]);
          setTrustedEntities([]);
          setDeviceTokens([]);
          setPendingIncoming([]);
          if (!isAuthPage) {
            router.replace("/login");
          }
          return;
        }
        const data = (await res.json()) as WorkspaceResponse & {
          error?: string;
          schemaPending?: boolean;
        };

        if (!res.ok) {
          if (data.schemaPending) {
            setSchemaPending(true);
          } else if (data.error) {
            showToast(data.error);
          }
          return;
        }

        setSchemaPending(false);
        setVaultSchemaPending(Boolean(data.vaultSchemaPending));
        setProfile(data.profile);
        setLanguageState(data.profile.preferredLang || "en");
        setMembers(data.members);
        setPendingIncoming(data.pendingIncoming);
        setThreats(data.threats);
        setTrustedEntities(data.trustedEntities);
        setDeviceTokens(data.deviceTokens);

        setSelectedThreatId((prev) =>
          prev && !data.threats.some((t) => t.id === prev) ? null : prev
        );
        setSelectedMemberId((prev) =>
          prev !== "all" && !data.members.some((m) => m.id === prev) ? "all" : prev
        );

        void syncPushStateFromEndpoints(data.pushInfo);

        if (typeof window !== "undefined") {
          const params = new URLSearchParams(window.location.search);
          const threatParam = params.get("threat");
          if (threatParam && data.threats.some((t) => t.id === threatParam)) {
            setSelectedThreatId(threatParam);
            params.delete("threat");
            const nextUrl = params.toString()
              ? `${window.location.pathname}?${params.toString()}`
              : window.location.pathname;
            window.history.replaceState({}, "", nextUrl);
          }
        }
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : "Failed to load workspace"
        );
      } finally {
        setLoading(false);
        inFlightWorkspaceRef.current = null;
      }
    })();

    inFlightWorkspaceRef.current = promise;
    return promise;
  }, [isAuthPage, router, showToast, syncPushStateFromEndpoints]);

  const refreshPushState = useCallback(async () => {
    const supported = isWebPushSupportedInBrowser();
    setPushSupported(supported);
    if (!supported) {
      setPushPermission("unsupported");
      setPushSubscribed(false);
      return;
    }
    setPushPermission(Notification.permission);
    try {
      const [endpoint, serverRes] = await Promise.all([
        getBrowserPushEndpoint(),
        fetch("/api/push/subscribe", { cache: "no-store" }),
      ]);
      if (serverRes.ok) {
        const info = (await serverRes.json()) as {
          vapidPublicKey?: string | null;
          endpoints?: string[];
          schemaPending?: boolean;
        };
        if (info.vapidPublicKey) setVapidPublicKey(info.vapidPublicKey);
        setPushSchemaPending(Boolean(info.schemaPending));
        setPushSubscribed(
          Boolean(endpoint && info.endpoints?.includes(endpoint))
        );
      } else {
        setPushSubscribed(Boolean(endpoint));
      }
    } catch {
      setPushSubscribed(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      void navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (isAuthPage) return;
    void refreshWorkspace();
  }, [isAuthPage, refreshWorkspace]);

  // Live Supabase Realtime subscription on threat_events (instant sync across linked devices)
  useEffect(() => {
    if (isAuthPage || !profile?.id) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`threat-events-live-${profile.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "threat_events",
        },
        () => {
          if (Date.now() - lastLocalMutationAtRef.current < 3500) return;
          showToast("🚨 New scam or SOS alert detected — syncing live!");
          void refreshWorkspace();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "threat_events",
        },
        () => {
          if (Date.now() - lastLocalMutationAtRef.current < 3500) return;
          void refreshWorkspace();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "threat_events",
        },
        () => {
          if (Date.now() - lastLocalMutationAtRef.current < 3500) return;
          void refreshWorkspace();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "family_links",
        },
        () => {
          void refreshWorkspace();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [isAuthPage, profile?.id, refreshWorkspace, showToast]);

  const setLanguage = useCallback(
    (lang: Language) => {
      setLanguageState(lang);
      setLanguageVersion((v) => v + 1);
      if (profile) {
        void fetch("/api/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ preferredLang: lang }),
        });
      }
    },
    [profile]
  );

  const openThreatDrawer = useCallback((threatId: string) => {
    setSelectedThreatId(threatId);
  }, []);

  const closeThreatDrawer = useCallback(() => {
    setSelectedThreatId(null);
  }, []);

  const openHelpline = useCallback((context?: HelplineContextData) => {
    setHelplineContext(context ?? null);
    setHelplineOpen(true);
  }, []);

  const closeHelpline = useCallback(() => {
    setHelplineOpen(false);
  }, []);

  const analyzeThreat = useCallback(
    async (payload: AnalyzePayload): Promise<AnalysisPipelineResult | null> => {
      try {
        let res: Response;
        if (payload.files && payload.files.length > 0) {
          const fd = new FormData();
          fd.append("source", payload.source);
          if (payload.text) fd.append("text", payload.text);
          if (payload.senderLabel) fd.append("senderLabel", payload.senderLabel);
          if (payload.phoneNumber) fd.append("phoneNumber", payload.phoneNumber);
          if (payload.qrString) fd.append("qrString", payload.qrString);
          if (payload.subject) fd.append("subject", payload.subject);
          if (payload.replyToLabel) fd.append("replyToLabel", payload.replyToLabel);
          if (payload.emailAuthHeader) fd.append("emailAuthHeader", payload.emailAuthHeader);
          if (payload.allowExternalEmailIntel) {
            fd.append("allowExternalEmailIntel", "true");
          }
          if (payload.bypassCache) fd.append("bypassCache", "true");
          if (payload.saveSafeScan) fd.append("saveSafeScan", "true");
          for (const file of payload.files) {
            fd.append("files", file);
          }
          res = await fetch("/api/analyze", { method: "POST", body: fd });
        } else {
          res = await fetch("/api/analyze", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
        }

        const data = (await res.json()) as {
          analysis?: AnalysisPipelineResult;
          error?: string;
        };
        if (!res.ok || !data.analysis) {
          showToast(data.error || "Analysis failed.");
          return null;
        }

        if (data.analysis.savedToDatabase) {
          lastLocalMutationAtRef.current = Date.now();
          void refreshWorkspace();
          showToast(
            data.analysis.isPrivate
              ? `Saved privately to your Vault (${data.analysis.riskScore}/100 Safe).`
              : `Flagged (${data.analysis.riskScore}/100) and saved to Family Timeline.`
          );
        } else if (data.analysis.decision === "whitelist_safe") {
          showToast("Trusted Whitelist match — cleared locally.");
        } else if (data.analysis.decision === "local_benign_skipped_ai") {
          showToast("Cleared locally at Stage 1 — 0 AI calls made.");
        } else {
          showToast(`Checked — low risk (${data.analysis.riskScore}/100).`);
        }

        return data.analysis;
      } catch {
        showToast("Network error running threat analysis.");
        return null;
      }
    },
    [refreshWorkspace, showToast]
  );

  const updateThreatStatus = useCallback(
    async (
      threatId: string,
      status: ThreatEvent["status"],
      note?: string
    ) => {
      lastLocalMutationAtRef.current = Date.now();
      const res = await fetch(`/api/threats/${threatId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, familyNote: note }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast(data.error || "Failed to update alert.");
        return;
      }
      await refreshWorkspace();
    },
    [refreshWorkspace, showToast]
  );

  const acknowledgeThreat = useCallback(
    async (threatId: string, note?: string) => {
      await updateThreatStatus(threatId, "family_acknowledged", note);
      showToast("Alert acknowledged.");
    },
    [updateThreatStatus, showToast]
  );

  const markThreatSafe = useCallback(
    async (threatId: string) => {
      await updateThreatStatus(threatId, "marked_safe");
      showToast("Marked safe & added to Trusted Whitelist.");
    },
    [updateThreatStatus, showToast]
  );

  const confirmThreatScam = useCallback(
    async (threatId: string) => {
      lastLocalMutationAtRef.current = Date.now();
      const res = await fetch(`/api/threats/${threatId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "confirmed_scam" }),
      });
      const data = (await res.json()) as {
        error?: string;
        blockedEntities?: string[];
      };
      if (!res.ok) {
        showToast(data.error || "Failed to confirm scam.");
        return;
      }
      await refreshWorkspace();
      const blocked = data.blockedEntities ?? [];
      showToast(
        blocked.length > 0
          ? `Confirmed scam — blocked ${blocked.slice(0, 2).join(", ")} for future scans.`
          : "Confirmed as scam & saved to Threat Feed history."
      );
    },
    [refreshWorkspace, showToast]
  );

  const deleteThreat = useCallback(
    async (threatId: string) => {
      try {
        lastLocalMutationAtRef.current = Date.now();
        const res = await fetch(`/api/threats/${threatId}`, {
          method: "DELETE",
        });
        const data = (await res.json()) as { error?: string };
        if (!res.ok) {
          showToast(data.error || "Could not delete alert.");
          return false;
        }
        setThreats((prev) => prev.filter((t) => t.id !== threatId));
        setSelectedThreatId((curr) => (curr === threatId ? null : curr));
        showToast("Alert deleted permanently.");
        return true;
      } catch {
        showToast("Network error deleting alert.");
        return false;
      }
    },
    [showToast]
  );

  const createFamilyInvite = useCallback(
    async (
      relationLabel: string,
      invitedEmail: string,
      requesterRelation?: string
    ) => {
      const res = await fetch("/api/family/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          relationLabel,
          requesterRelation: requesterRelation || "Family",
          invitedEmail,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast(data.error || "Could not send invitation.");
        return false;
      }
      showToast(`Invitation sent to ${invitedEmail.trim().toLowerCase()}.`);
      void refreshWorkspace();
      return true;
    },
    [refreshWorkspace, showToast]
  );

  const updateDisplayName = useCallback(
    async (fullName: string) => {
      const clean = fullName.trim();
      if (!clean) return false;
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName: clean }),
      });
      if (!res.ok) {
        showToast("Could not update display name.");
        return false;
      }
      showToast("Display name updated.");
      void refreshWorkspace();
      return true;
    },
    [refreshWorkspace, showToast]
  );

  const updateProfilePhone = useCallback(
    async (phone: string) => {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phone.trim() }),
      });
      if (!res.ok) {
        showToast("Could not update phone number.");
        return false;
      }
      showToast("Emergency callback phone number saved.");
      void refreshWorkspace();
      return true;
    },
    [refreshWorkspace, showToast]
  );

  const enablePushAlerts = useCallback(async () => {
    if (!vapidPublicKey) {
      showToast("VAPID public key is not configured.");
      return false;
    }
    const res = await subscribeBrowserToWebPush(vapidPublicKey);
    await refreshPushState();
    if (!res.ok) {
      showToast(res.error || "Could not enable push alerts.");
      return false;
    }
    showToast("Instant OS scam pop-ups enabled on this browser!");
    return true;
  }, [refreshPushState, showToast, vapidPublicKey]);

  const disablePushAlerts = useCallback(async () => {
    await unsubscribeBrowserWebPush();
    await refreshPushState();
    showToast("Browser scam pop-ups paused.");
  }, [refreshPushState, showToast]);

  const sendTestPushPopup = useCallback(async () => {
    const res = await fetch("/api/push/test", { method: "POST" });
    const data = (await res.json()) as {
      error?: string;
      summary?: { sent: number; subscriptionsCount: number };
    };
    if (!res.ok) {
      showToast(data.error || "Could not send test pop-up.");
      return;
    }
    if ((data.summary?.sent ?? 0) > 0) {
      showToast("Test OS pop-up sent! Check your screen corner.");
    } else {
      showToast("Enable pop-up notifications first, then retry.");
    }
  }, [showToast]);

  const triggerEmergencySos = useCallback(
    async (payload: { incidentType: string; note?: string }) => {
      try {
        lastLocalMutationAtRef.current = Date.now();
        const res = await fetch("/api/sos", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          threatId?: string;
          pushSummary?: { sent?: number };
          error?: string;
        };
        if (!res.ok || !data.ok) {
          showToast(data.error || "Could not send SOS alert.");
          return { ok: false };
        }
        await refreshWorkspace();
        showToast("SOS alert sent to linked family protectors!");
        return {
          ok: true,
          threatId: data.threatId,
          sentCount: data.pushSummary?.sent ?? 0,
        };
      } catch {
        showToast("Network error sending SOS.");
        return { ok: false };
      }
    },
    [refreshWorkspace, showToast]
  );

  const shareThreatWithFamily = useCallback(
    async (
      result: AnalysisPipelineResult,
      userNote?: string
    ): Promise<string | null> => {
      try {
        lastLocalMutationAtRef.current = Date.now();
        const res = await fetch("/api/threats/share", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            threatId: result.threatId,
            source: result.source,
            title: result.title,
            flaggedSnippet: result.redactedSnippet,
            aiContextSummary: result.aiContextSummary,
            riskScore: result.riskScore,
            riskLevel: result.riskLevel,
            scamCategory: result.scamCategory,
            ruleSignals: result.ruleSignals,
            explanation: result.explanation,
            recommendedActions: result.recommendedActions,
            indicators: result.indicators,
            userNote,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          threatId?: string;
          pushSummary?: {
            sent?: number;
            ownerSent?: number;
            familySent?: number;
            familyRecipientsCount?: number;
          };
          error?: string;
        };
        if (!res.ok || !data.ok) {
          showToast(data.error || "Could not share with family.");
          return null;
        }
        await refreshWorkspace();
        const hasRecipients = hasActiveFamilyRecipients(members);
        const sharingState = hasRecipients
          ? "sharing_active"
          : getFamilySharingState(members);
        showToast(
          buildShareResultToast({
            sharingState,
            pushSummary: data.pushSummary,
          })
        );
        return data.threatId ?? result.threatId ?? null;
      } catch {
        showToast("Network error sharing with family.");
        return null;
      }
    },
    [members, refreshWorkspace, showToast]
  );

  const acceptFamilyInvite = useCallback(
    async (linkId: string, shareMyThreats: boolean) => {
      const res = await fetch("/api/family/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ linkId, shareMyThreats }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast(data.error || "Could not accept invite.");
        return false;
      }
      showToast("Family account linked with consent!");
      void refreshWorkspace();
      return true;
    },
    [refreshWorkspace, showToast]
  );

  const toggleMySharing = useCallback(
    async (linkId: string, nextShare: boolean) => {
      const res = await fetch(`/api/family/${linkId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shareMyThreats: nextShare }),
      });
      if (!res.ok) {
        showToast("Failed to update sharing preference.");
        return;
      }
      showToast(nextShare ? "Alert sharing enabled." : "Alert sharing paused.");
      void refreshWorkspace();
    },
    [refreshWorkspace, showToast]
  );

  const declineIncomingInvite = useCallback(
    async (linkId: string) => {
      const res = await fetch(`/api/family/${linkId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "revoked" }),
      });
      if (res.ok) {
        showToast("Invitation declined.");
        void refreshWorkspace();
      }
    },
    [refreshWorkspace, showToast]
  );

  const removeFamilyLink = useCallback(
    async (linkId: string) => {
      const res = await fetch(`/api/family/${linkId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        showToast("Could not remove family link.");
        return;
      }
      setSelectedMemberId("all");
      showToast("Family link removed.");
      void refreshWorkspace();
    },
    [refreshWorkspace, showToast]
  );

  const addTrustedEntity = useCallback(
    async (entity: {
      entityType?: TrustedEntity["entityType"];
      value: string;
      label: string;
    }) => {
      const res = await fetch("/api/whitelist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(entity),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast(data.error || "Could not add whitelist entry.");
        return;
      }
      showToast(`Added ${entity.value} to Trusted Whitelist.`);
      void refreshWorkspace();
    },
    [refreshWorkspace, showToast]
  );

  const removeTrustedEntity = useCallback(
    async (id: string) => {
      const res = await fetch(`/api/whitelist/${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        showToast("Removed from Trusted Whitelist.");
        void refreshWorkspace();
      }
    },
    [refreshWorkspace, showToast]
  );

  const generateDeviceToken = useCallback(
    async (deviceLabel?: string) => {
      const res = await fetch("/api/devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceLabel }),
      });
      if (!res.ok) {
        showToast("Failed to create device token.");
        return;
      }
      showToast("New 6-digit Android device token generated.");
      void refreshWorkspace();
    },
    [refreshWorkspace, showToast]
  );

  const deleteDeviceToken = useCallback(
    async (id: string) => {
      const res = await fetch(`/api/devices/${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        showToast("Device token revoked.");
        void refreshWorkspace();
      }
    },
    [refreshWorkspace, showToast]
  );

  const signOut = useCallback(async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    setProfile(null);
    setMembers([]);
    setThreats([]);
    setTrustedEntities([]);
    setDeviceTokens([]);
    router.push("/login");
    router.refresh();
  }, [router]);

  const value = useMemo<UnityVaultContextValue>(
    () => ({
      loading: isAuthPage ? false : loading,
      schemaPending,
      vaultSchemaPending,
      profile,
      language,
      languageVersion,
      setLanguage,
      selectedMemberId,
      setSelectedMemberId,
      members,
      pendingIncoming,
      threats,
      trustedEntities,
      deviceTokens,
      selectedThreatId,
      openThreatDrawer,
      closeThreatDrawer,
      helplineOpen,
      helplineContext,
      openHelpline,
      closeHelpline,
      refreshWorkspace,
      analyzeThreat,
      shareThreatWithFamily,
      acknowledgeThreat,
      markThreatSafe,
      confirmThreatScam,
      deleteThreat,
      createFamilyInvite,
      updateDisplayName,
      updateProfilePhone,
      pushSupported,
      pushPermission,
      pushSubscribed,
      pushSchemaPending,
      enablePushAlerts,
      disablePushAlerts,
      sendTestPushPopup,
      triggerEmergencySos,
      acceptFamilyInvite,
      toggleMySharing,
      declineIncomingInvite,
      removeFamilyLink,
      addTrustedEntity,
      removeTrustedEntity,
      generateDeviceToken,
      deleteDeviceToken,
      signOut,
      toastMessage,
      dismissToast: () => setToastMessage(null),
    }),
    [
      isAuthPage,
      loading,
      schemaPending,
      vaultSchemaPending,
      profile,
      language,
      languageVersion,
      setLanguage,
      selectedMemberId,
      members,
      pendingIncoming,
      threats,
      trustedEntities,
      deviceTokens,
      selectedThreatId,
      openThreatDrawer,
      closeThreatDrawer,
      helplineOpen,
      helplineContext,
      openHelpline,
      closeHelpline,
      refreshWorkspace,
      analyzeThreat,
      shareThreatWithFamily,
      acknowledgeThreat,
      markThreatSafe,
      confirmThreatScam,
      deleteThreat,
      createFamilyInvite,
      updateDisplayName,
      updateProfilePhone,
      pushSupported,
      pushPermission,
      pushSubscribed,
      pushSchemaPending,
      enablePushAlerts,
      disablePushAlerts,
      sendTestPushPopup,
      triggerEmergencySos,
      acceptFamilyInvite,
      toggleMySharing,
      declineIncomingInvite,
      removeFamilyLink,
      addTrustedEntity,
      removeTrustedEntity,
      generateDeviceToken,
      deleteDeviceToken,
      signOut,
      toastMessage,
    ]
  );

  return (
    <UnityVaultContext.Provider value={value}>
      {children}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-20 right-4 z-50 max-w-sm rounded-2xl border border-saffron-brand/40 bg-indigo-brand px-4 py-3 text-sm font-medium text-white shadow-xl"
        >
          <div className="flex items-start justify-between gap-3">
            <span className="leading-snug">{toastMessage}</span>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              className="shrink-0 text-xs text-saffron-tint hover:text-white"
            >
              ×
            </button>
          </div>
        </div>
      )}
    </UnityVaultContext.Provider>
  );
}

export function useUnityVault(): UnityVaultContextValue {
  const ctx = useContext(UnityVaultContext);
  if (!ctx) {
    throw new Error("useUnityVault must be used within UnityVaultProvider");
  }
  return ctx;
}
