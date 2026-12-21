"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { AnalysisPipelineResult } from "@/lib/threat-engine/types";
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
  phoneNumber?: string;
  qrString?: string;
  subject?: string;
  files?: File[];
  bypassCache?: boolean;
}

interface HelplineContextData {
  threatTitle?: string;
  threatSnippet?: string;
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
}

interface UnityVaultContextValue {
  loading: boolean;
  schemaPending: boolean;
  profile: UserProfile | null;
  language: Language;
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
  acknowledgeThreat: (threatId: string, note?: string) => Promise<void>;
  markThreatSafe: (threatId: string) => Promise<void>;
  confirmThreatScam: (threatId: string) => Promise<void>;
  createFamilyInvite: (
    relationLabel: string,
    invitedEmail: string,
    requesterRelation?: string
  ) => Promise<boolean>;
  updateDisplayName: (fullName: string) => Promise<boolean>;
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

const PUBLIC_AUTH_ROUTES = ["/login", "/signup"];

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
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [language, setLanguageState] = useState<Language>("en");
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

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const refreshWorkspace = useCallback(async () => {
    try {
      const res = await fetch("/api/workspace", { cache: "no-store" });
      if (res.status === 401) {
        setProfile(null);
        setMembers([]);
        setThreats([]);
        setTrustedEntities([]);
        setDeviceTokens([]);
        setPendingIncoming([]);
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
      setProfile(data.profile);
      setLanguageState(data.profile.preferredLang || "en");
      setMembers(data.members);
      setPendingIncoming(data.pendingIncoming);
      setThreats(data.threats);
      setTrustedEntities(data.trustedEntities);
      setDeviceTokens(data.deviceTokens);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to load workspace"
      );
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (isAuthPage) return;
    let active = true;
    (async () => {
      if (!active) return;
      await refreshWorkspace();
    })();
    return () => {
      active = false;
    };
  }, [isAuthPage, refreshWorkspace]);

  const setLanguage = useCallback(
    (lang: Language) => {
      setLanguageState(lang);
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
          if (payload.bypassCache) fd.append("bypassCache", "true");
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
          await refreshWorkspace();
          showToast(
            `Flagged (${data.analysis.riskScore}/100) and saved to Threat Feed.`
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
      await updateThreatStatus(threatId, "confirmed_scam");
      showToast("Confirmed as scam.");
    },
    [updateThreatStatus, showToast]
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
      profile,
      language,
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
      acknowledgeThreat,
      markThreatSafe,
      confirmThreatScam,
      createFamilyInvite,
      updateDisplayName,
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
      profile,
      language,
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
      acknowledgeThreat,
      markThreatSafe,
      confirmThreatScam,
      createFamilyInvite,
      updateDisplayName,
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
