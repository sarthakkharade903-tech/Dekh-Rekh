"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import {
  INITIAL_FAMILY_MEMBERS,
  INITIAL_THREATS,
  INITIAL_TRUSTED_ENTITIES,
  SIMULATED_SCAM_PRESET,
} from "@/data/mockThreats";
import type {
  FamilyMember,
  Language,
  ThreatEvent,
  TrustedEntity,
} from "@/types/unityvault";

interface HelplineContextData {
  threatTitle?: string;
  threatSnippet?: string;
}

interface DemoStoreState {
  language: Language;
  selectedMemberId: string; // "all" or specific memberId
  members: FamilyMember[];
  threats: ThreatEvent[];
  trustedEntities: TrustedEntity[];
  inviteCode: string;
}

const STORAGE_KEY = "unityvault_unified_v2";

const DEFAULT_STORE_STATE: DemoStoreState = {
  language: "en",
  selectedMemberId: "all",
  members: INITIAL_FAMILY_MEMBERS,
  threats: INITIAL_THREATS,
  trustedEntities: INITIAL_TRUSTED_ENTITIES,
  inviteCode: "UV-4829",
};

let cachedClientState: DemoStoreState | null = null;
const storeListeners = new Set<() => void>();

function readClientStore(): DemoStoreState {
  if (cachedClientState) return cachedClientState;
  if (typeof window === "undefined") return DEFAULT_STORE_STATE;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DemoStoreState>;
      cachedClientState = {
        language: parsed.language ?? DEFAULT_STORE_STATE.language,
        selectedMemberId:
          parsed.selectedMemberId ?? DEFAULT_STORE_STATE.selectedMemberId,
        members:
          Array.isArray(parsed.members) && parsed.members.length > 0
            ? parsed.members
            : DEFAULT_STORE_STATE.members,
        threats:
          Array.isArray(parsed.threats) && parsed.threats.length > 0
            ? parsed.threats
            : DEFAULT_STORE_STATE.threats,
        trustedEntities: Array.isArray(parsed.trustedEntities)
          ? parsed.trustedEntities
          : DEFAULT_STORE_STATE.trustedEntities,
        inviteCode: parsed.inviteCode ?? DEFAULT_STORE_STATE.inviteCode,
      };
      return cachedClientState;
    }
  } catch {
    // Fall back to default state
  }
  cachedClientState = DEFAULT_STORE_STATE;
  return cachedClientState;
}

function updateClientStore(
  updater: (prev: DemoStoreState) => DemoStoreState
) {
  const prev = readClientStore();
  const next = updater(prev);
  cachedClientState = next;
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota issues
    }
  }
  storeListeners.forEach((listener) => listener());
}

function resetClientStore() {
  cachedClientState = DEFAULT_STORE_STATE;
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore errors
    }
  }
  storeListeners.forEach((listener) => listener());
}

function subscribeStore(listener: () => void) {
  storeListeners.add(listener);
  return () => {
    storeListeners.delete(listener);
  };
}

function getServerSnapshot(): DemoStoreState {
  return DEFAULT_STORE_STATE;
}

interface UnityVaultContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  selectedMemberId: string;
  setSelectedMemberId: (id: string) => void;
  members: FamilyMember[];
  threats: ThreatEvent[];
  trustedEntities: TrustedEntity[];
  inviteCode: string;
  selectedThreatId: string | null;
  openThreatDrawer: (threatId: string) => void;
  closeThreatDrawer: () => void;
  helplineOpen: boolean;
  helplineContext: HelplineContextData | null;
  openHelpline: (context?: HelplineContextData) => void;
  closeHelpline: () => void;
  simulateIncomingScam: () => ThreatEvent;
  acknowledgeThreat: (threatId: string, note?: string) => void;
  markThreatSafe: (threatId: string) => void;
  confirmThreatScam: (threatId: string) => void;
  addFamilyMember: (name: string, relation: string, email: string) => void;
  toggleMemberConsent: (memberId: string) => void;
  removeFamilyMember: (memberId: string) => void;
  addTrustedEntity: (entity: Omit<TrustedEntity, "id">) => void;
  removeTrustedEntity: (id: string) => void;
  resetDemoState: () => void;
  toastMessage: string | null;
  dismissToast: () => void;
}

const UnityVaultContext = createContext<UnityVaultContextValue | null>(null);

export function UnityVaultProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const store = useSyncExternalStore(
    subscribeStore,
    readClientStore,
    getServerSnapshot
  );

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
    const timer = window.setTimeout(() => setToastMessage(null), 3800);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const setLanguage = useCallback((lang: Language) => {
    updateClientStore((prev) => ({ ...prev, language: lang }));
  }, []);

  const setSelectedMemberId = useCallback((id: string) => {
    updateClientStore((prev) => ({ ...prev, selectedMemberId: id }));
  }, []);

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

  const simulateIncomingScam = useCallback(() => {
    const targetMember =
      store.selectedMemberId !== "all"
        ? store.members.find((m) => m.id === store.selectedMemberId) ??
          store.members[0]
        : store.members[0];

    const newThreat: ThreatEvent = {
      ...SIMULATED_SCAM_PRESET,
      id: `thr-sim-${Date.now()}`,
      memberId: targetMember.id,
      memberName: targetMember.name,
      detectedAtLabel: {
        en: "Just now",
        hi: "अभी-अभी",
        mr: "आत्ताच",
      },
    };
    updateClientStore((prev) => ({
      ...prev,
      threats: [newThreat, ...prev.threats],
    }));

    const toastByLang: Record<Language, string> = {
      en: `Sample alert added for ${targetMember.name}.`,
      hi: `${targetMember.name} के लिए नमुना अलर्ट जोड़ा गया।`,
      mr: `${targetMember.name} यांच्यासाठी नमुना अलर्ट जोडला गेला.`,
    };
    showToast(toastByLang[store.language]);
    return newThreat;
  }, [store.selectedMemberId, store.members, store.language, showToast]);

  const acknowledgeThreat = useCallback(
    (threatId: string, note?: string) => {
      updateClientStore((prev) => ({
        ...prev,
        threats: prev.threats.map((item) =>
          item.id === threatId
            ? {
                ...item,
                status: "family_acknowledged",
                familyNote: note ?? item.familyNote,
              }
            : item
        ),
      }));
      const msg: Record<Language, string> = {
        en: "Alert acknowledged.",
        hi: "अलर्ट की पुष्टि हुई।",
        mr: "अलर्टची नोंद घेतली गेली.",
      };
      showToast(msg[store.language]);
    },
    [store.language, showToast]
  );

  const markThreatSafe = useCallback(
    (threatId: string) => {
      updateClientStore((prev) => {
        const target = prev.threats.find((t) => t.id === threatId);
        const selfMember = prev.members.find((m) => m.isSelf) ?? prev.members[0];
        const nextThreats = prev.threats.map((item) =>
          item.id === threatId
            ? { ...item, status: "marked_safe" as const }
            : item
        );
        let nextTrusted = prev.trustedEntities;
        if (target) {
          const candidateValue =
            target.indicators.upiAddress ||
            target.indicators.phoneNumber ||
            target.indicators.senderLabel;
          if (
            candidateValue &&
            !prev.trustedEntities.some((e) => e.value === candidateValue)
          ) {
            nextTrusted = [
              {
                id: `tr-${Date.now()}`,
                entityType: target.indicators.upiAddress
                  ? "upi_id"
                  : target.indicators.phoneNumber
                    ? "phone"
                    : "sender",
                value: candidateValue,
                label: target.title.en,
                addedBy: selfMember.name,
              },
              ...prev.trustedEntities,
            ];
          }
        }
        return {
          ...prev,
          threats: nextThreats,
          trustedEntities: nextTrusted,
        };
      });
      const msg: Record<Language, string> = {
        en: "Marked safe & added to Trusted Whitelist.",
        hi: "सुरक्षित चिह्नित व विश्वसनीय सूची में जोड़ा गया।",
        mr: "सुरक्षित म्हणून नोंदवले व विश्वासू यादीत जोडले.",
      };
      showToast(msg[store.language]);
    },
    [store.language, showToast]
  );

  const confirmThreatScam = useCallback(
    (threatId: string) => {
      updateClientStore((prev) => ({
        ...prev,
        threats: prev.threats.map((item) =>
          item.id === threatId ? { ...item, status: "confirmed_scam" } : item
        ),
      }));
      const msg: Record<Language, string> = {
        en: "Confirmed as scam.",
        hi: "धोखाधड़ी के रूप में दर्ज किया गया।",
        mr: "फसवणूक म्हणून निश्चित केले.",
      };
      showToast(msg[store.language]);
    },
    [store.language, showToast]
  );

  const addFamilyMember = useCallback(
    (name: string, relation: string, email: string) => {
      const cleanName = name.trim();
      if (!cleanName) return;
      const newMember: FamilyMember = {
        id: `mem-${Date.now()}`,
        name: cleanName,
        relation: {
          en: relation.trim() || "Family",
          hi: relation.trim() || "परिवार",
          mr: relation.trim() || "कुटुंब",
        },
        email: email.trim() || "family@example.com",
        isSelf: false,
        consentActive: true,
      };
      updateClientStore((prev) => ({
        ...prev,
        members: [...prev.members, newMember],
      }));
      const msg: Record<Language, string> = {
        en: `${cleanName} linked to your Family Circle.`,
        hi: `${cleanName} को परिवार मंडल में जोड़ा गया।`,
        mr: `${cleanName} यांना कुटुंब मंडळात जोडले गेले.`,
      };
      showToast(msg[store.language]);
    },
    [store.language, showToast]
  );

  const toggleMemberConsent = useCallback((memberId: string) => {
    updateClientStore((prev) => ({
      ...prev,
      members: prev.members.map((m) =>
        m.id === memberId ? { ...m, consentActive: !m.consentActive } : m
      ),
    }));
  }, []);

  const removeFamilyMember = useCallback(
    (memberId: string) => {
      updateClientStore((prev) => {
        const nextMembers = prev.members.filter(
          (m) => m.isSelf || m.id !== memberId
        );
        return {
          ...prev,
          members: nextMembers,
          selectedMemberId:
            prev.selectedMemberId === memberId ? "all" : prev.selectedMemberId,
        };
      });
      const msg: Record<Language, string> = {
        en: "Family member removed.",
        hi: "सदस्य हटाया गया।",
        mr: "सदस्य काढला गेला.",
      };
      showToast(msg[store.language]);
    },
    [store.language, showToast]
  );

  const addTrustedEntity = useCallback(
    (entity: Omit<TrustedEntity, "id">) => {
      updateClientStore((prev) => ({
        ...prev,
        trustedEntities: [
          { ...entity, id: `tr-${Date.now()}` },
          ...prev.trustedEntities,
        ],
      }));
      const msg: Record<Language, string> = {
        en: `Added ${entity.value} to Trusted Whitelist.`,
        hi: `${entity.value} को विश्वसनीय सूची में जोड़ा गया।`,
        mr: `${entity.value} विश्वासू यादीत जोडले गेले.`,
      };
      showToast(msg[store.language]);
    },
    [store.language, showToast]
  );

  const removeTrustedEntity = useCallback(
    (id: string) => {
      updateClientStore((prev) => ({
        ...prev,
        trustedEntities: prev.trustedEntities.filter((item) => item.id !== id),
      }));
      const msg: Record<Language, string> = {
        en: "Removed from Trusted Whitelist.",
        hi: "विश्वसनीय सूची से हटाया गया।",
        mr: "विश्वासू यादीतून काढले गेले.",
      };
      showToast(msg[store.language]);
    },
    [store.language, showToast]
  );

  const resetDemoState = useCallback(() => {
    resetClientStore();
    setSelectedThreatId(null);
    setHelplineOpen(false);
    showToast("Demo data reset.");
  }, [showToast]);

  const value = useMemo<UnityVaultContextValue>(
    () => ({
      language: store.language,
      setLanguage,
      selectedMemberId: store.selectedMemberId,
      setSelectedMemberId,
      members: store.members,
      threats: store.threats,
      trustedEntities: store.trustedEntities,
      inviteCode: store.inviteCode,
      selectedThreatId,
      openThreatDrawer,
      closeThreatDrawer,
      helplineOpen,
      helplineContext,
      openHelpline,
      closeHelpline,
      simulateIncomingScam,
      acknowledgeThreat,
      markThreatSafe,
      confirmThreatScam,
      addFamilyMember,
      toggleMemberConsent,
      removeFamilyMember,
      addTrustedEntity,
      removeTrustedEntity,
      resetDemoState,
      toastMessage,
      dismissToast: () => setToastMessage(null),
    }),
    [
      store,
      setLanguage,
      setSelectedMemberId,
      selectedThreatId,
      openThreatDrawer,
      closeThreatDrawer,
      helplineOpen,
      helplineContext,
      openHelpline,
      closeHelpline,
      simulateIncomingScam,
      acknowledgeThreat,
      markThreatSafe,
      confirmThreatScam,
      addFamilyMember,
      toggleMemberConsent,
      removeFamilyMember,
      addTrustedEntity,
      removeTrustedEntity,
      resetDemoState,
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
