"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Clock,
  ExternalLink,
  Gauge,
  Headset,
  History,
  Mic,
  Phone,
  PhoneOff,
  Send,
  Share2,
  Shield,
  Siren,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { RiskBadge, SourceIcon, StatusPill } from "@/components/RiskBadge";
import { useUnityVault } from "@/components/UnityVaultProvider";
import {
  HELPLINE_SAMPLE_SCRIPT,
  LANGUAGE_LABELS,
  pickText,
  VOICE_HELPLINE_COPY,
} from "@/data/translations";
import {
  resolveActiveBotLanguage,
  type BotLanguageOverride,
} from "@/lib/safetyBotLanguage";
import {
  buildAskSafetyBotPrompt,
  buildUnknownCallerContent,
  isUnknownCallerRecord,
  UNKNOWN_CALLER_LABEL,
} from "@/lib/unknownCaller";
import type {
  Language,
  RiskLevel,
  ThreatSource,
  ThreatStatus,
} from "@/types/unityvault";

interface ChatTurn {
  id: string;
  sender: "bot" | "user";
  text: string;
  spokenSummary?: string;
  lang?: Language;
  createdAt?: string;
  portalSource?: string | null;
  provider?: string;
}

interface PortalTimelineEntry {
  id: string;
  portal: ThreatSource;
  dateTimeIst: string;
  createdAt: string;
  title: string;
  category: string;
  riskScore: number;
  riskLevel: RiskLevel;
  status: ThreatStatus;
  snippet: string;
}

interface CallFocus {
  threatId: string | null;
  portalSource: ThreatSource | "general";
  threatTitle?: string;
  threatSnippet?: string;
  isUnknownCaller?: boolean;
}

type CompanionTab = "companion" | "timeline";
type VoiceEngineMode = "sarvam" | "device";

interface SpeechRecInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult:
    | ((ev: {
        results: ArrayLike<{
          isFinal?: boolean;
          0?: { transcript?: string };
        }>;
      }) => void)
    | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const LANG_SPEECH_CODE: Record<Language, string> = {
  en: "en-IN",
  hi: "hi-IN",
  mr: "mr-IN",
};

const LANG_NATIVE_BADGE: Record<Language, string> = {
  en: "English",
  hi: "हिंदी",
  mr: "मराठी",
};

function formatMessageTime(iso?: string): string {
  if (!iso) return "Just now";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Just now";
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function formatDurationSec(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = String(totalSec % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function playSoftCue(kind: "start" | "send") {
  if (typeof window === "undefined") return;
  try {
    const Ctx = window.AudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = kind === "start" ? 640 : 860;
    gain.gain.setValueAtTime(0.045, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.085);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.09);
    osc.onended = () => void ctx.close().catch(() => {});
  } catch {
    // Non-critical acoustic cue
  }
}

function AudioEqualizerBars({
  mode,
  micLevel,
}: {
  mode: "idle" | "listening" | "thinking" | "speaking";
  micLevel: number;
}) {
  const multipliers = [0.55, 0.9, 1.0, 0.8, 0.5];
  return (
    <div
      aria-hidden="true"
      className="flex h-6 items-center gap-1"
    >
      {multipliers.map((mult, idx) => {
        const heightPct =
          mode === "listening"
            ? Math.max(22, Math.min(100, Math.round(micLevel * mult + 18)))
            : mode === "speaking"
              ? undefined
              : mode === "thinking"
                ? undefined
                : 24 + idx * 4;

        const animClass =
          mode === "speaking"
            ? "animate-pulse bg-saffron-brand"
            : mode === "thinking"
              ? "animate-pulse bg-indigo-brand"
              : mode === "listening"
                ? "bg-emerald-600 transition-[height] duration-75"
                : "bg-indigo-brand/25";

        return (
          <span
            key={idx}
            style={{
              height: heightPct
                ? `${heightPct}%`
                : `${Math.round(40 + mult * 55)}%`,
              animationDelay: `${idx * 110}ms`,
            }}
            className={`w-1 rounded-full ${animClass}`}
          />
        );
      })}
    </div>
  );
}

export function SafetyHelplineWorkspace({
  variant = "drawer",
  onClose,
}: {
  variant?: "drawer" | "page";
  onClose?: () => void;
}) {
  const {
    helplineOpen,
    helplineContext,
    language,
    languageVersion,
    setLanguage,
    openThreatDrawer,
    triggerEmergencySos,
  } = useUnityVault();

  const [botLangOverride, setBotLangOverride] =
    useState<BotLanguageOverride | null>(null);
  const activeBotLanguage = resolveActiveBotLanguage(
    language,
    languageVersion,
    botLangOverride
  );

  const isVisible = variant === "page" || helplineOpen;
  const contextKey = `${helplineContext?.threatId ?? ""}|${helplineContext?.threatTitle ?? ""}|${language}`;

  const [activeTab, setActiveTab] = useState<CompanionTab>("companion");
  const [showContextMenu, setShowContextMenu] = useState(false);
  const [showVoiceSettings, setShowVoiceSettings] = useState(false);

  const [manualCallFocusState, setManualCallFocusState] = useState<{
    key: string;
    focus: CallFocus | null;
  } | null>(null);
  const modeKey = `${helplineContext?.threatId ?? ""}|${helplineContext?.preferredMode ?? ""}|${variant}`;

  const activeFocus: CallFocus | null = useMemo(
    () =>
      manualCallFocusState?.key === modeKey
        ? manualCallFocusState.focus
        : helplineContext?.threatTitle
          ? {
              threatId: helplineContext.threatId ?? null,
              portalSource: helplineContext.portalSource ?? "general",
              threatTitle: helplineContext.threatTitle,
              threatSnippet: helplineContext.threatSnippet,
              isUnknownCaller: helplineContext.isUnknownCaller,
            }
          : null,
    [manualCallFocusState, modeKey, helplineContext]
  );

  const setSelectedCallFocus = useCallback(
    (focus: CallFocus | null) =>
      setManualCallFocusState({ key: modeKey, focus }),
    [modeKey]
  );

  const [input, setInput] = useState("");
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [portalTimeline, setPortalTimeline] = useState<PortalTimelineEntry[]>(
    []
  );
  const [apiSuggestedPrompts, setApiSuggestedPrompts] = useState<string[]>([]);
  const [chatFollowUpsState, setChatFollowUpsState] = useState<{
    key: string;
    questions: string[];
  } | null>(null);
  const chatFollowUps =
    chatFollowUpsState?.key === contextKey ? chatFollowUpsState.questions : null;

  const [schemaPending, setSchemaPending] = useState(false);
  const [sending, setSending] = useState(false);
  const [audioPreparing, setAudioPreparing] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [ttsProviderLabel, setTtsProviderLabel] = useState<string | null>(null);

  // Voice Settings
  const [voiceEngine, setVoiceEngine] = useState<VoiceEngineMode>("sarvam");
  const [voicePace, setVoicePace] = useState<0.88 | 1.0>(1.0);
  const [autoSpeakCall, setAutoSpeakCall] = useState(true);
  const [autoSilenceSend, setAutoSilenceSend] = useState(true);

  // Recording + Call Duration States
  const [callSeconds, setCallSeconds] = useState(0);
  const [clipRecording, setClipRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [micLevel, setMicLevel] = useState(0);
  const [livePreviewText, setLivePreviewText] = useState("");
  const [micError, setMicError] = useState<string | null>(null);

  const [emergencyActive, setEmergencyActive] = useState(false);
  const [sosSending, setSosSending] = useState(false);
  const [sosConfirmed, setSosConfirmed] = useState(false);

  // Critical Lifecycle & Audio Kill-Switch Refs
  const isMountedRef = useRef(true);
  const callSessionIdRef = useRef(1);
  const activeAbortRef = useRef<AbortController | null>(null);
  const loadEpochRef = useRef(0);
  const hasLocalTurnsRef = useRef(false);
  const lastInitialSentRef = useRef<string | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const initialSnapDoneRef = useRef(false);

  // Audio Playback & Mic Hardware Refs
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const playbackCtxRef = useRef<AudioContext | null>(null);
  const activeBufferSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const ttsBlobCacheRef = useRef<Map<string, string>>(new Map());
  const previewRecRef = useRef<SpeechRecInstance | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafLevelRef = useRef<number | null>(null);
  const recTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const cancelClipFlagRef = useRef(false);
  const speechStartedRef = useRef(false);
  const lastLoudAtRef = useRef<number>(0);

  // Must be called synchronously inside user click/tap handlers so Chrome/Edge/Android
  // keep audio playback unlocked even 10-20s later after async AI + Sarvam synthesis.
  const unlockPlaybackAudio = useCallback(() => {
    if (typeof window === "undefined") return;
    try {
      if (window.AudioContext) {
        if (
          !playbackCtxRef.current ||
          playbackCtxRef.current.state === "closed"
        ) {
          playbackCtxRef.current = new window.AudioContext();
        }
        if (playbackCtxRef.current.state === "suspended") {
          void playbackCtxRef.current.resume().catch(() => {});
        }
      }
      if (!audioElRef.current) {
        const el = new Audio();
        el.preload = "auto";
        audioElRef.current = el;
      }
    } catch {
      // Safe no-op if audio context unavailable
    }
  }, []);

  const silenceExternalAudio = useCallback(() => {
    if (activeBufferSourceRef.current) {
      try {
        activeBufferSourceRef.current.onended = null;
        activeBufferSourceRef.current.stop();
        activeBufferSourceRef.current.disconnect();
      } catch {
        // Ignore already stopped Web Audio node
      }
      activeBufferSourceRef.current = null;
    }
    if (audioElRef.current) {
      const el = audioElRef.current;
      el.onended = null;
      el.onerror = null;
      el.pause();
      el.removeAttribute("src");
      try {
        el.load();
      } catch {
        // Ignore media reset error
      }
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const stopAudioPlayback = useCallback(() => {
    silenceExternalAudio();
    setSpeakingId(null);
    setAudioPreparing(false);
  }, [silenceExternalAudio]);

  const releaseExternalHardware = useCallback(() => {
    if (recTimerRef.current) {
      clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    if (rafLevelRef.current !== null) {
      cancelAnimationFrame(rafLevelRef.current);
      rafLevelRef.current = null;
    }
    if (previewRecRef.current) {
      try {
        previewRecRef.current.onresult = null;
        previewRecRef.current.onerror = null;
        previewRecRef.current.onend = null;
        previewRecRef.current.stop();
      } catch {
        // ignore stop error
      }
      previewRecRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }
    speechStartedRef.current = false;
  }, []);

  const stopRecordingHardware = useCallback(() => {
    releaseExternalHardware();
    setMicLevel(0);
    setRecordingSeconds(0);
    setLivePreviewText("");
  }, [releaseExternalHardware]);

  // Pure external kill-switch (safe inside effects/unmount with zero setState calls)
  const abortAndSilenceExternalMedia = useCallback(() => {
    callSessionIdRef.current += 1;
    if (activeAbortRef.current) {
      activeAbortRef.current.abort();
      activeAbortRef.current = null;
    }
    cancelClipFlagRef.current = true;
    try {
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        mediaRecorderRef.current.onstop = null;
        mediaRecorderRef.current.stop();
      }
    } catch {
      // ignore recorder stop error
    }
    mediaRecorderRef.current = null;
    recordedChunksRef.current = [];
    releaseExternalHardware();
    silenceExternalAudio();
  }, [releaseExternalHardware, silenceExternalAudio]);

  // Full Kill-Switch + React UI reset for user action handlers (End Call / Clear / X)
  const terminateCallSession = useCallback(() => {
    abortAndSilenceExternalMedia();
    setMicLevel(0);
    setRecordingSeconds(0);
    setLivePreviewText("");
    setSpeakingId(null);
    setAudioPreparing(false);
    setClipRecording(false);
    setSending(false);
  }, [abortAndSilenceExternalMedia]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      abortAndSilenceExternalMedia();
      if (playbackCtxRef.current && playbackCtxRef.current.state !== "closed") {
        void playbackCtxRef.current.close().catch(() => {});
        playbackCtxRef.current = null;
      }
    };
  }, [abortAndSilenceExternalMedia]);

  // Trigger external audio/network/mic kill-switch immediately whenever modal is hidden
  useEffect(() => {
    if (!isVisible) {
      abortAndSilenceExternalMedia();
    }
  }, [isVisible, abortAndSilenceExternalMedia]);

  // Connected live timer (resets when closed/reopened)
  useEffect(() => {
    if (!isVisible) {
      return;
    }
    const startAt = Date.now();
    const id = setInterval(() => {
      setCallSeconds(Math.floor((Date.now() - startAt) / 1000));
    }, 1000);
    return () => {
      clearInterval(id);
      setCallSeconds(0);
    };
  }, [isVisible]);

  const speakWithBrowserFallback = useCallback(
    (
      id: string,
      textToSpeak: string,
      targetLang: Language,
      expectedSessionId?: number,
      fallbackReason?: string | null
    ) => {
      if (
        !isMountedRef.current ||
        (expectedSessionId !== undefined &&
          callSessionIdRef.current !== expectedSessionId)
      ) {
        return;
      }
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        setSpeakingId(null);
        return;
      }
      stopAudioPlayback();
      const reasonSuffix = fallbackReason ? ` • Fallback: ${fallbackReason}` : "";
      const utterance = new SpeechSynthesisUtterance(textToSpeak);
      utterance.lang = LANG_SPEECH_CODE[targetLang];
      utterance.rate = voicePace;
      utterance.onstart = () => {
        if (
          !isMountedRef.current ||
          (expectedSessionId !== undefined &&
            callSessionIdRef.current !== expectedSessionId)
        ) {
          window.speechSynthesis.cancel();
          return;
        }
        setSpeakingId(id);
        setTtsProviderLabel(
          `Device Voice (${LANG_NATIVE_BADGE[targetLang]}${reasonSuffix})`
        );
      };
      utterance.onend = () => {
        if (isMountedRef.current) setSpeakingId(null);
      };
      utterance.onerror = () => {
        if (isMountedRef.current) setSpeakingId(null);
      };
      window.speechSynthesis.speak(utterance);
    },
    [stopAudioPlayback, voicePace]
  );

  const playBase64Wav = useCallback(
    async (
      id: string,
      textKey: string,
      targetLang: Language,
      audioBase64: string,
      mimeType: string,
      providerLabel: string,
      fallbackText: string,
      expectedSessionId: number
    ) => {
      if (
        !isMountedRef.current ||
        callSessionIdRef.current !== expectedSessionId
      ) {
        return;
      }

      const dataUrl = `data:${mimeType || "audio/wav"};base64,${audioBase64}`;
      const cacheKey = `${targetLang}|${voicePace}|${textKey}`;
      if (ttsBlobCacheRef.current.size >= 40) {
        const firstKey = ttsBlobCacheRef.current.keys().next().value;
        if (firstKey) ttsBlobCacheRef.current.delete(firstKey);
      }
      ttsBlobCacheRef.current.set(cacheKey, dataUrl);

      try {
        stopAudioPlayback();
        if (
          !isMountedRef.current ||
          callSessionIdRef.current !== expectedSessionId
        ) {
          return;
        }

        // Primary path: Web Audio API AudioContext unlocked synchronously on user tap
        // (avoids Chrome/Edge NotAllowedError when async reply + Sarvam arrive >5s later!)
        const ctx = playbackCtxRef.current;
        if (ctx && ctx.state !== "closed") {
          try {
            if (ctx.state === "suspended") {
              await ctx.resume();
            }
            const rawBin = window.atob(audioBase64);
            const bytes = new Uint8Array(rawBin.length);
            for (let i = 0; i < rawBin.length; i += 1) {
              bytes[i] = rawBin.charCodeAt(i);
            }
            const decoded = await ctx.decodeAudioData(bytes.buffer.slice(0));
            if (
              !isMountedRef.current ||
              callSessionIdRef.current !== expectedSessionId
            ) {
              return;
            }
            const srcNode = ctx.createBufferSource();
            srcNode.buffer = decoded;
            srcNode.connect(ctx.destination);
            activeBufferSourceRef.current = srcNode;
            setSpeakingId(id);
            setTtsProviderLabel(providerLabel);
            srcNode.onended = () => {
              if (activeBufferSourceRef.current === srcNode) {
                activeBufferSourceRef.current = null;
              }
              if (isMountedRef.current) setSpeakingId(null);
            };
            srcNode.start(0);
            return;
          } catch {
            // Fall through cleanly to persistent HTMLAudioElement
          }
        }

        const audio = new Audio(dataUrl);
        audioElRef.current = audio;
        setSpeakingId(id);
        setTtsProviderLabel(providerLabel);
        audio.onended = () => {
          if (isMountedRef.current) setSpeakingId(null);
        };
        audio.onerror = () =>
          speakWithBrowserFallback(
            id,
            fallbackText,
            targetLang,
            expectedSessionId,
            "audio_element_error"
          );
        await audio.play();
        if (
          !isMountedRef.current ||
          callSessionIdRef.current !== expectedSessionId
        ) {
          audio.pause();
          audio.removeAttribute("src");
          setSpeakingId(null);
        }
      } catch {
        speakWithBrowserFallback(
          id,
          fallbackText,
          targetLang,
          expectedSessionId,
          "autoplay_blocked"
        );
      }
    },
    [speakWithBrowserFallback, stopAudioPlayback, voicePace]
  );

  const speakTurn = useCallback(
    async (id: string, textToSpeak: string, turnLang?: Language) => {
      const clean = textToSpeak.trim();
      if (!clean) return;
      unlockPlaybackAudio();
      const targetLang = turnLang ?? language;
      stopAudioPlayback();
      const mySession = callSessionIdRef.current;

      if (voiceEngine === "device") {
        speakWithBrowserFallback(id, clean, targetLang, mySession);
        return;
      }

      const cacheKey = `${targetLang}|${voicePace}|${clean}`;
      const cachedUrl = ttsBlobCacheRef.current.get(cacheKey);
      if (cachedUrl) {
        const b64 = cachedUrl.split(",")[1];
        if (b64) {
          await playBase64Wav(
            id,
            clean,
            targetLang,
            b64,
            "audio/wav",
            `Sarvam HD (${LANG_NATIVE_BADGE[targetLang]} • Cached)`,
            clean,
            mySession
          );
          return;
        }
      }

      if (activeAbortRef.current) {
        activeAbortRef.current.abort();
      }
      const ctrl = new AbortController();
      activeAbortRef.current = ctrl;

      let fallbackReason: string | null = null;
      try {
        setAudioPreparing(true);
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: clean,
            language: targetLang,
            pace: voicePace,
          }),
          signal: ctrl.signal,
        });
        if (!isMountedRef.current || callSessionIdRef.current !== mySession) {
          return;
        }
        const data = (await res.json()) as {
          ok?: boolean;
          audioBase64?: string;
          mimeType?: string;
          cached?: boolean;
          reason?: string;
        };
        setAudioPreparing(false);
        if (callSessionIdRef.current !== mySession) return;
        if (data.ok && data.audioBase64) {
          await playBase64Wav(
            id,
            clean,
            targetLang,
            data.audioBase64,
            data.mimeType || "audio/wav",
            `Sarvam HD (${LANG_NATIVE_BADGE[targetLang]}${data.cached ? " • Cached" : ""})`,
            clean,
            mySession
          );
          return;
        }
        fallbackReason = data.reason ?? (res.ok ? "sarvam_empty" : `http_${res.status}`);
      } catch (err) {
        setAudioPreparing(false);
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        fallbackReason = "tts_network_error";
      } finally {
        if (activeAbortRef.current === ctrl) {
          activeAbortRef.current = null;
        }
      }

      if (isMountedRef.current && callSessionIdRef.current === mySession) {
        speakWithBrowserFallback(
          id,
          clean,
          targetLang,
          mySession,
          fallbackReason
        );
      }
    },
    [
      language,
      playBase64Wav,
      speakWithBrowserFallback,
      stopAudioPlayback,
      unlockPlaybackAudio,
      voiceEngine,
      voicePace,
    ]
  );

  // Shared 2-Phase NDJSON Stream Consumer (instant text first, voice right behind!)
  const consumeNdjsonBotStream = useCallback(
    async (
      res: Response,
      tempUserId: string,
      wantsSpeak: boolean,
      mySession: number,
      fallbackLang: Language
    ) => {
      if (!res.body) {
        throw new Error("Empty stream");
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let botTurnId = `b-${Date.now()}`;
      let activeReplyLang: Language = fallbackLang;
      let activeSpokenText = "";

      const handleEvent = (rawLine: string) => {
        const line = rawLine.trim();
        if (!line) return;
        if (!isMountedRef.current || callSessionIdRef.current !== mySession) {
          return;
        }

        const evt = JSON.parse(line) as {
          type?: "reply" | "audio";
          transcript?: string;
          reply?: string;
          spokenSummary?: string;
          resolvedLanguage?: Language;
          emergencyDetected?: boolean;
          followUpQuestions?: string[];
          provider?: string;
          schemaPending?: boolean;
          portalTimeline?: PortalTimelineEntry[];
          audioBase64?: string | null;
          audioMimeType?: string | null;
          ttsCached?: boolean;
          ttsFallback?: string | null;
          ttsFallbackReason?: string | null;
        };

        if (evt.type === "reply") {
          activeReplyLang = evt.resolvedLanguage ?? fallbackLang;
          if (activeReplyLang !== fallbackLang) {
            setBotLangOverride({
              baseVersion: languageVersion,
              lang: activeReplyLang,
            });
          }
          if (evt.transcript) {
            setTurns((prev) =>
              prev.map((t) =>
                t.id === tempUserId ? { ...t, text: evt.transcript! } : t
              )
            );
          }
          if (evt.schemaPending !== undefined) {
            setSchemaPending(evt.schemaPending);
          }
          if (evt.portalTimeline) {
            setPortalTimeline(evt.portalTimeline);
          }
          if (evt.followUpQuestions && evt.followUpQuestions.length > 0) {
            setChatFollowUpsState({
              key: `${helplineContext?.threatId ?? ""}|${helplineContext?.threatTitle ?? ""}|${activeReplyLang}`,
              questions: evt.followUpQuestions,
            });
          }
          if (evt.emergencyDetected) {
            setEmergencyActive(true);
          }

          const replyText =
            evt.reply || HELPLINE_SAMPLE_SCRIPT[activeReplyLang].replyFallback;
          activeSpokenText = evt.spokenSummary || replyText;
          botTurnId = `b-${Date.now()}`;

          setTurns((prev) => [
            ...prev,
            {
              id: botTurnId,
              sender: "bot",
              text: replyText,
              spokenSummary: activeSpokenText,
              lang: activeReplyLang,
              createdAt: new Date().toISOString(),
              provider: evt.provider,
            },
          ]);
          setSending(false);

          if (wantsSpeak) {
            if (voiceEngine === "device") {
              speakWithBrowserFallback(
                botTurnId,
                activeSpokenText,
                activeReplyLang,
                mySession
              );
            } else {
              setAudioPreparing(true);
            }
          }
        } else if (evt.type === "audio") {
          setAudioPreparing(false);
          if (
            !wantsSpeak ||
            voiceEngine !== "sarvam" ||
            callSessionIdRef.current !== mySession
          ) {
            return;
          }
          if (evt.audioBase64) {
            void playBase64Wav(
              botTurnId,
              activeSpokenText,
              activeReplyLang,
              evt.audioBase64,
              evt.audioMimeType || "audio/wav",
              `Sarvam HD (${LANG_NATIVE_BADGE[activeReplyLang]}${evt.ttsCached ? " • Cached" : ""})`,
              activeSpokenText,
              mySession
            );
          } else {
            speakWithBrowserFallback(
              botTurnId,
              activeSpokenText,
              activeReplyLang,
              mySession,
              evt.ttsFallbackReason
            );
          }
        }
      };

      while (true) {
        if (!isMountedRef.current || callSessionIdRef.current !== mySession) {
          void reader.cancel().catch(() => {});
          return;
        }
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const ln of lines) {
          handleEvent(ln);
        }
      }

      if (buffer.trim()) {
        handleEvent(buffer);
      }
      setAudioPreparing(false);
    },
    [
      helplineContext?.threatId,
      helplineContext?.threatTitle,
      languageVersion,
      playBase64Wav,
      speakWithBrowserFallback,
      voiceEngine,
    ]
  );

  // Load workspace chat & timeline memory
  useEffect(() => {
    if (!isVisible) return;
    let active = true;
    const epoch = ++loadEpochRef.current;
    (async () => {
      try {
        const params = new URLSearchParams({ lang: language });
        const targetTid = activeFocus?.threatId ?? helplineContext?.threatId;
        if (targetTid) {
          params.set("threatId", targetTid);
        }
        const targetUnknown =
          activeFocus?.isUnknownCaller ?? helplineContext?.isUnknownCaller;
        if (targetUnknown !== undefined) {
          params.set("isUnknownCaller", String(targetUnknown));
        }
        const res = await fetch(`/api/safety-bot?${params.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok || !active) return;
        const data = (await res.json()) as {
          messages?: Array<{
            id: string;
            role: "user" | "bot";
            content: string;
            portal_source?: string | null;
            provider?: string;
            created_at?: string;
          }>;
          portalTimeline?: PortalTimelineEntry[];
          suggestedQuestions?: string[];
          schemaPending?: boolean;
        };
        if (!active) return;
        setSchemaPending(Boolean(data.schemaPending));
        if (data.portalTimeline) {
          setPortalTimeline(data.portalTimeline);
        }
        if (data.suggestedQuestions && data.suggestedQuestions.length > 0) {
          setApiSuggestedPrompts(data.suggestedQuestions);
        }
        if (
          loadEpochRef.current === epoch &&
          !hasLocalTurnsRef.current &&
          data.messages &&
          data.messages.length > 0
        ) {
          const ordered = [...data.messages].sort((a, b) => {
            const tA = a.created_at ? new Date(a.created_at).getTime() : 0;
            const tB = b.created_at ? new Date(b.created_at).getTime() : 0;
            if (Math.abs(tA - tB) <= 10) {
              return (a.role === "user" ? 0 : 1) - (b.role === "user" ? 0 : 1);
            }
            return tA - tB;
          });
          setTurns(
            ordered.map((m) => ({
              id: m.id,
              sender: m.role,
              text: m.content,
              createdAt: m.created_at,
              portalSource: m.portal_source,
              provider: m.provider,
            }))
          );
        }
      } catch {
        // Keep active view cleanly
      }
    })();
    return () => {
      active = false;
    };
  }, [
    isVisible,
    activeFocus?.threatId,
    helplineContext?.threatId,
    activeFocus?.isUnknownCaller,
    helplineContext?.isUnknownCaller,
    language,
  ]);

  useEffect(() => {
    if (!isVisible || activeTab !== "companion") {
      if (!isVisible) initialSnapDoneRef.current = false;
      return;
    }
    const el = chatScrollRef.current;
    if (!el) return;
    const raf = requestAnimationFrame(() => {
      el.scrollTo({
        top: el.scrollHeight,
        behavior: initialSnapDoneRef.current ? "smooth" : "auto",
      });
      if (turns.length > 0) {
        initialSnapDoneRef.current = true;
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [isVisible, activeTab, turns.length, sending]);

  const sendQuestion = useCallback(
    async (
      promptText: string,
      overrideFocus?: CallFocus | null,
      options?: { speakReply?: boolean }
    ) => {
      const trimmed = promptText.trim();
      if (!trimmed || sending) return;

      stopAudioPlayback();
      if (activeAbortRef.current) {
        activeAbortRef.current.abort();
      }
      const ctrl = new AbortController();
      activeAbortRef.current = ctrl;
      const mySession = callSessionIdRef.current;

      const resolvedFocus =
        overrideFocus !== undefined ? overrideFocus : activeFocus;
      const wantsSpeak = options?.speakReply ?? autoSpeakCall;
      const wantsSarvam = wantsSpeak && voiceEngine === "sarvam";

      loadEpochRef.current += 1;
      hasLocalTurnsRef.current = true;
      const tempUserId = `u-${Date.now()}`;
      setTurns((prev) => [
        ...prev,
        {
          id: tempUserId,
          sender: "user",
          text: trimmed,
          createdAt: new Date().toISOString(),
          portalSource: resolvedFocus?.portalSource ?? "general",
        },
      ]);
      setInput("");
      setMicError(null);
      setSending(true);

      try {
        const res = await fetch("/api/safety-bot", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            question: trimmed,
            language: activeBotLanguage,
            portalSource: resolvedFocus?.portalSource ?? "general",
            threatId: resolvedFocus?.threatId ?? null,
            threatTitle: resolvedFocus?.threatTitle,
            threatSnippet: resolvedFocus?.threatSnippet,
            isUnknownCaller: resolvedFocus?.isUnknownCaller,
            includeTts: wantsSarvam,
            stream: true,
            voicePace,
          }),
          signal: ctrl.signal,
        });
        await consumeNdjsonBotStream(
          res,
          tempUserId,
          wantsSpeak,
          mySession,
          activeBotLanguage
        );
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (!isMountedRef.current || callSessionIdRef.current !== mySession) {
          return;
        }
        const botTurnId = `b-${Date.now()}`;
        const fb = HELPLINE_SAMPLE_SCRIPT[activeBotLanguage].replyFallback;
        setTurns((prev) => [
          ...prev,
          {
            id: botTurnId,
            sender: "bot",
            text: fb,
            spokenSummary: fb,
            lang: activeBotLanguage,
            createdAt: new Date().toISOString(),
          },
        ]);
      } finally {
        if (activeAbortRef.current === ctrl) {
          activeAbortRef.current = null;
        }
        if (isMountedRef.current) {
          setSending(false);
          setAudioPreparing(false);
        }
      }
    },
    [
      activeBotLanguage,
      activeFocus,
      autoSpeakCall,
      consumeNdjsonBotStream,
      sending,
      stopAudioPlayback,
      voiceEngine,
      voicePace,
    ]
  );

  const sendRecordedVoiceClip = useCallback(
    async (audioBlob: Blob) => {
      if (sending || audioBlob.size === 0) return;

      stopAudioPlayback();
      if (activeAbortRef.current) {
        activeAbortRef.current.abort();
      }
      const ctrl = new AbortController();
      activeAbortRef.current = ctrl;
      const mySession = callSessionIdRef.current;

      const wantsSpeak = autoSpeakCall;
      const wantsSarvam = wantsSpeak && voiceEngine === "sarvam";

      loadEpochRef.current += 1;
      hasLocalTurnsRef.current = true;
      const tempUserId = `u-${Date.now()}`;
      setTurns((prev) => [
        ...prev,
        {
          id: tempUserId,
          sender: "user",
          text: "🎙️ Listening & understanding...",
          createdAt: new Date().toISOString(),
          portalSource: activeFocus?.portalSource ?? "general",
        },
      ]);
      setSending(true);
      setMicError(null);

      try {
        const fd = new FormData();
        const ext = audioBlob.type.includes("mp4")
          ? "m4a"
          : audioBlob.type.includes("ogg")
            ? "ogg"
            : "webm";
        fd.append(
          "audio",
          new File([audioBlob], `voice.${ext}`, {
            type: audioBlob.type || "audio/webm",
          })
        );
        fd.append("language", activeBotLanguage);
        fd.append("portalSource", activeFocus?.portalSource ?? "general");
        if (activeFocus?.threatId) fd.append("threatId", activeFocus.threatId);
        if (activeFocus?.threatTitle)
          fd.append("threatTitle", activeFocus.threatTitle);
        if (activeFocus?.threatSnippet)
          fd.append("threatSnippet", activeFocus.threatSnippet);
        if (activeFocus?.isUnknownCaller !== undefined)
          fd.append("isUnknownCaller", String(activeFocus.isUnknownCaller));
        if (wantsSarvam) {
          fd.append("includeTts", "true");
          fd.append("voicePace", String(voicePace));
        }
        fd.append("stream", "true");

        const res = await fetch("/api/safety-bot", {
          method: "POST",
          body: fd,
          signal: ctrl.signal,
        });
        await consumeNdjsonBotStream(
          res,
          tempUserId,
          wantsSpeak,
          mySession,
          activeBotLanguage
        );
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (!isMountedRef.current || callSessionIdRef.current !== mySession) {
          return;
        }
        const botTurnId = `b-${Date.now()}`;
        const fb = HELPLINE_SAMPLE_SCRIPT[activeBotLanguage].replyFallback;
        setTurns((prev) => [
          ...prev,
          {
            id: botTurnId,
            sender: "bot",
            text: fb,
            spokenSummary: fb,
            lang: activeBotLanguage,
            createdAt: new Date().toISOString(),
          },
        ]);
      } finally {
        if (activeAbortRef.current === ctrl) {
          activeAbortRef.current = null;
        }
        if (isMountedRef.current) {
          setSending(false);
          setAudioPreparing(false);
        }
      }
    },
    [
      activeBotLanguage,
      activeFocus,
      autoSpeakCall,
      consumeNdjsonBotStream,
      sending,
      stopAudioPlayback,
      voiceEngine,
      voicePace,
    ]
  );

  const finishCallRecording = useCallback(
    (cancel: boolean) => {
      if (!cancel) unlockPlaybackAudio();
      cancelClipFlagRef.current = cancel;
      if (!cancel) playSoftCue("send");
      try {
        if (
          mediaRecorderRef.current &&
          mediaRecorderRef.current.state !== "inactive"
        ) {
          mediaRecorderRef.current.stop();
        } else {
          stopRecordingHardware();
          setClipRecording(false);
        }
      } catch {
        stopRecordingHardware();
        setClipRecording(false);
      }
    },
    [stopRecordingHardware, unlockPlaybackAudio]
  );

  const startCallRecording = useCallback(async () => {
    setMicError(null);
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setMicError(
        "Microphone capture requires Chrome or Edge on localhost / HTTPS."
      );
      return;
    }

    stopAudioPlayback();
    unlockPlaybackAudio();
    cancelClipFlagRef.current = false;
    speechStartedRef.current = false;
    lastLoudAtRef.current = performance.now();
    recordedChunksRef.current = [];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!isMountedRef.current) {
        for (const t of stream.getTracks()) t.stop();
        return;
      }
      mediaStreamRef.current = stream;

      // Optional non-blocking visual preview caption ONLY (never submits Web Speech hallucination)
      try {
        const win = window as Window & {
          SpeechRecognition?: new () => SpeechRecInstance;
          webkitSpeechRecognition?: new () => SpeechRecInstance;
        };
        const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
        if (Rec) {
          const rec = new Rec();
          previewRecRef.current = rec;
          rec.lang = LANG_SPEECH_CODE[activeBotLanguage];
          rec.interimResults = true;
          rec.maxAlternatives = 1;
          rec.onresult = (ev) => {
            let line = "";
            for (let i = 0; i < ev.results.length; i += 1) {
              const part = ev.results[i]?.[0]?.transcript;
              if (part) line += `${part} `;
            }
            if (line.trim()) {
              setLivePreviewText(line.trim());
            }
          };
          rec.onerror = () => {};
          rec.onend = () => {};
          rec.start();
        }
      } catch {
        // Optional caption preview only
      }

      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      try {
        const AudioCtx = window.AudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          src.connect(analyser);
          const dataArr = new Uint8Array(analyser.frequencyBinCount);
          const startedAt = performance.now();

          const tick = () => {
            analyser.getByteFrequencyData(dataArr);
            const avg =
              dataArr.reduce((acc, v) => acc + v, 0) /
              Math.max(1, dataArr.length);
            const normalized = Math.min(100, Math.round((avg / 128) * 100));
            setMicLevel(normalized);

            const now = performance.now();
            if (normalized >= 13) {
              speechStartedRef.current = true;
              lastLoudAtRef.current = now;
            }
            // Auto-send smoothly after 1.8s pause once speech has started
            if (
              autoSilenceSend &&
              speechStartedRef.current &&
              now - startedAt > 1200 &&
              now - lastLoudAtRef.current > 1800 &&
              recorder.state === "recording"
            ) {
              finishCallRecording(false);
              return;
            }
            // Hard safety cap at 18s
            if (now - startedAt > 18000 && recorder.state === "recording") {
              finishCallRecording(false);
              return;
            }
            rafLevelRef.current = requestAnimationFrame(tick);
          };
          rafLevelRef.current = requestAnimationFrame(tick);
        }
      } catch {
        // Fallback manual stop if AudioContext unavailable
      }

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
      };
      recorder.onstop = () => {
        const wasCancelled = cancelClipFlagRef.current;
        const mimeType = recorder.mimeType || "audio/webm";
        const blob = new Blob(recordedChunksRef.current, { type: mimeType });
        recordedChunksRef.current = [];
        stopRecordingHardware();
        setClipRecording(false);
        if (!wasCancelled && blob.size > 500 && isMountedRef.current) {
          void sendRecordedVoiceClip(blob);
        }
      };

      playSoftCue("start");
      recorder.start();
      setRecordingSeconds(0);
      setClipRecording(true);
      recTimerRef.current = setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch {
      stopRecordingHardware();
      setClipRecording(false);
      setMicError("Microphone permission was blocked. Allow mic in browser.");
    }
  }, [
    activeBotLanguage,
    autoSilenceSend,
    finishCallRecording,
    sendRecordedVoiceClip,
    stopAudioPlayback,
    stopRecordingHardware,
    unlockPlaybackAudio,
  ]);

  const handleSelectAlertContext = (entry: PortalTimelineEntry) => {
    setShowContextMenu(false);
    setActiveTab("companion");
    const isUnknown = isUnknownCallerRecord({
      scamCategory: entry.category,
      title: entry.title,
    });
    const focusObj: CallFocus = {
      threatId: entry.id,
      portalSource: entry.portal,
      threatTitle: entry.title,
      threatSnippet: entry.snippet,
      isUnknownCaller: isUnknown,
    };
    setSelectedCallFocus(focusObj);
    const question = buildAskSafetyBotPrompt({
      titleText: entry.title,
      language,
      isUnknown,
      mode: "timeline",
    });
    void sendQuestion(question, focusObj, { speakReply: autoSpeakCall });
  };

  useEffect(() => {
    if (!isVisible) {
      lastInitialSentRef.current = null;
      return;
    }
    const q = helplineContext?.initialQuestion?.trim();
    if (!q) return;
    const token = `${helplineContext?.threatId ?? ""}|${q}`;
    if (lastInitialSentRef.current === token) return;
    lastInitialSentRef.current = token;
    const t = setTimeout(() => {
      void sendQuestion(q);
    }, 30);
    return () => clearTimeout(t);
  }, [
    isVisible,
    helplineContext?.initialQuestion,
    helplineContext?.threatId,
    sendQuestion,
  ]);

  if (!isVisible) return null;

  const script = HELPLINE_SAMPLE_SCRIPT[language];
  const vCopy = VOICE_HELPLINE_COPY[language];

  const activeScanFollowUps = helplineContext?.localizedFollowUps?.[language];
  const visiblePrompts =
    chatFollowUps && chatFollowUps.length > 0
      ? chatFollowUps
      : activeScanFollowUps && activeScanFollowUps.length > 0
        ? activeScanFollowUps
        : apiSuggestedPrompts.length > 0
          ? apiSuggestedPrompts
          : activeFocus?.isUnknownCaller
            ? buildUnknownCallerContent().followUpQuestions[language]
            : activeFocus?.threatTitle
              ? [
                  `Is "${activeFocus.threatTitle}" safe or dangerous?`,
                  "How do I verify this officially without tapping links?",
                  "What if someone in my family already replied?",
                ]
              : vCopy.elderlyStarters;

  const promptSectionLabel =
    chatFollowUps && chatFollowUps.length > 0
      ? language === "hi"
        ? "आगे पूछें (स्थिति के अनुसार)"
        : language === "mr"
          ? "पुढे विचारा (परिस्थितीनुसार)"
          : "Suggested Next Questions"
      : activeFocus?.threatTitle
        ? language === "hi"
          ? "इस जांच से जुड़े सवाल"
          : language === "mr"
            ? "या तपासणीशी संबंधित प्रश्न"
            : "Questions For This Alert"
        : vCopy.starterHeading;

  const greetingTurn: ChatTurn = {
    id: "greet",
    sender: "bot",
    text: activeFocus?.threatTitle
      ? `${script.greeting}\n\nFocused Alert: "${activeFocus.threatTitle}"`
      : script.greeting,
    spokenSummary: script.greeting,
    lang: language,
  };

  const displayTurns = [greetingTurn, ...turns];
  const lastUserTurn = [...turns].reverse().find((t) => t.sender === "user");

  const clearHistory = async () => {
    loadEpochRef.current += 1;
    hasLocalTurnsRef.current = false;
    terminateCallSession();
    setTurns([]);
    setEmergencyActive(false);
    setBotLangOverride(null);
    await fetch("/api/safety-bot", { method: "DELETE" }).catch(() => {});
  };

  const handleEndCall = () => {
    terminateCallSession();
    onClose?.();
  };

  const handleTriggerCallSos = async () => {
    if (sosSending) return;
    setSosSending(true);
    const res = await triggerEmergencySos({
      incidentType: "shared_otp",
      note: lastUserTurn?.text
        ? `Safety Helpline SOS: ${lastUserTurn.text.slice(0, 180)}`
        : "Triggered directly from AI Safety Helpline call.",
    });
    setSosSending(false);
    if (res.ok) setSosConfirmed(true);
  };

  const studioMode: "idle" | "listening" | "thinking" | "speaking" =
    clipRecording
      ? "listening"
      : sending
        ? "thinking"
        : speakingId || audioPreparing
          ? "speaking"
          : "idle";

  const statusHeadline =
    studioMode === "listening"
      ? `${vCopy.stateRecording} (${formatDurationSec(recordingSeconds)})`
      : studioMode === "thinking"
        ? vCopy.stateThinking
        : audioPreparing
          ? vCopy.preparingVoiceLabel
          : studioMode === "speaking"
            ? vCopy.stateSpeaking
            : vCopy.stateReady;

  const shellClass =
    variant === "page"
      ? "flex flex-1 min-h-0 w-full flex-col overflow-hidden rounded-2xl border border-border-warm bg-surface shadow-lg"
      : "flex h-[90vh] max-h-[840px] min-h-0 w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-surface shadow-2xl sm:rounded-3xl";

  return (
    <div
      className={shellClass}
      onClick={(e) => e.stopPropagation()}
    >
      {/* 1. Compact Companion Header */}
      <div className="relative flex flex-wrap items-center justify-between gap-2 bg-indigo-brand px-3.5 py-2 text-white sm:px-5 sm:py-3">
        <div className="flex items-center gap-2.5">
          <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-saffron-brand text-white shadow-xs">
            <Headset className="h-4 w-4" />
            <span
              className={`absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-indigo-brand ${
                clipRecording
                  ? "bg-emerald-400 animate-ping"
                  : speakingId
                    ? "bg-saffron-bright"
                    : "bg-emerald-400"
              }`}
            />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-extrabold sm:text-base">
                {script.title}
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/12 px-2 py-0.5 text-[10px] font-bold text-indigo-100">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                {formatDurationSec(callSeconds)} • {LANG_NATIVE_BADGE[activeBotLanguage]}
              </span>
            </div>
            <p className="hidden text-[10px] text-indigo-100/90 line-clamp-1 sm:block">
              {vCopy.aiIdentityNotice}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {(["en", "hi", "mr"] as Language[]).map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => {
                setBotLangOverride(null);
                setLanguage(lang);
              }}
              className={`rounded-lg px-2 py-1 text-[11px] font-extrabold transition-colors ${
                language === lang
                  ? "bg-saffron-bright text-indigo-brand"
                  : "bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              {LANGUAGE_LABELS[lang].short}
            </button>
          ))}

          <button
            type="button"
            title={vCopy.voiceSettingsLabel}
            aria-label={vCopy.voiceSettingsLabel}
            onClick={() => {
              setShowContextMenu(false);
              setShowVoiceSettings((v) => !v);
            }}
            className={`rounded-lg p-1.5 transition-colors ${
              showVoiceSettings
                ? "bg-saffron-bright text-indigo-brand"
                : "bg-white/10 text-white hover:bg-white/20"
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>

          {variant === "drawer" && (
            <Link
              href="/helpline"
              onClick={handleEndCall}
              title={vCopy.fullScreenLink}
              aria-label={vCopy.fullScreenLink}
              className="rounded-lg bg-white/10 p-1.5 text-indigo-100 hover:bg-white/20 hover:text-white"
            >
              <ExternalLink className="h-4 w-4" />
            </Link>
          )}

          {onClose && (
            <button
              type="button"
              onClick={handleEndCall}
              aria-label={vCopy.endCall}
              className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-extrabold text-white shadow-2xs hover:bg-red-700"
            >
              <PhoneOff className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{vCopy.endCall}</span>
            </button>
          )}
        </div>

        {/* Compact Voice Settings Popover */}
        {showVoiceSettings && (
          <div className="absolute top-14 right-4 z-40 w-68 space-y-2.5 rounded-2xl border border-border-warm bg-surface p-3.5 text-xs text-ink shadow-xl">
            <div className="flex items-center justify-between font-extrabold">
              <span>{vCopy.voiceSettingsLabel}</span>
              <button
                type="button"
                onClick={() => setShowVoiceSettings(false)}
                className="rounded-lg p-0.5 text-ink-muted hover:bg-subtle"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setVoiceEngine("sarvam")}
                className={`rounded-xl px-2.5 py-2 font-bold ${
                  voiceEngine === "sarvam"
                    ? "bg-indigo-brand text-white"
                    : "border border-border-warm bg-canvas text-ink-secondary"
                }`}
              >
                {vCopy.sarvamVoiceLabel}
              </button>
              <button
                type="button"
                onClick={() => setVoiceEngine("device")}
                className={`rounded-xl px-2.5 py-2 font-bold ${
                  voiceEngine === "device"
                    ? "bg-indigo-brand text-white"
                    : "border border-border-warm bg-canvas text-ink-secondary"
                }`}
              >
                {vCopy.deviceVoiceLabel}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-ink-secondary">Pace</span>
              <button
                type="button"
                onClick={() => setVoicePace((p) => (p === 0.88 ? 1.0 : 0.88))}
                className="inline-flex items-center gap-1 rounded-lg border border-border-warm bg-canvas px-2.5 py-1 font-bold text-ink"
              >
                <Gauge className="h-3 w-3 text-saffron-brand" />
                {voicePace === 0.88
                  ? vCopy.slowPaceLabel
                  : vCopy.normalPaceLabel}
              </button>
            </div>

            <label className="flex cursor-pointer items-center justify-between font-semibold text-ink-secondary">
              <span>{vCopy.autoSpeakLabel}</span>
              <input
                type="checkbox"
                checked={autoSpeakCall}
                onChange={(e) => setAutoSpeakCall(e.target.checked)}
                className="h-4 w-4 rounded text-indigo-brand"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between font-semibold text-ink-secondary">
              <span>{vCopy.autoSilenceLabel}</span>
              <input
                type="checkbox"
                checked={autoSilenceSend}
                onChange={(e) => setAutoSilenceSend(e.target.checked)}
                className="h-4 w-4 rounded text-indigo-brand"
              />
            </label>
          </div>
        )}
      </div>

      {/* 2. Single Sleek Context Selector + 2-Tab Navigation Bar */}
      <div className="relative flex flex-wrap items-center justify-between gap-2 border-b border-border-warm bg-canvas px-4 py-2">
        <div className="relative flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setShowVoiceSettings(false);
              setShowContextMenu((v) => !v);
            }}
            className="inline-flex max-w-60 items-center gap-1.5 rounded-xl border border-border-warm bg-surface px-2.5 py-1.5 text-xs font-bold text-ink shadow-2xs hover:border-indigo-brand/40 sm:max-w-72"
          >
            {activeFocus?.threatTitle ? (
              <SourceIcon
                source={activeFocus.portalSource === "general" ? "message" : activeFocus.portalSource}
                className="h-3.5 w-3.5 shrink-0 text-saffron-brand"
              />
            ) : (
              <Shield className="h-3.5 w-3.5 shrink-0 text-indigo-brand" />
            )}
            <span className="truncate">
              {activeFocus?.threatTitle
                ? activeFocus.threatTitle
                : vCopy.generalCallBtn}
            </span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
          </button>

          {showContextMenu && (
            <div className="absolute top-10 left-0 z-40 w-80 max-w-[90vw] space-y-1.5 rounded-2xl border border-border-warm bg-surface p-2.5 shadow-xl">
              <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                {vCopy.contextLabel}
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedCallFocus(null);
                  setShowContextMenu(false);
                }}
                className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-bold transition-colors ${
                  !activeFocus?.threatTitle
                    ? "bg-indigo-brand text-white"
                    : "text-ink hover:bg-subtle"
                }`}
              >
                <Shield className="h-3.5 w-3.5 shrink-0" />
                <span>{vCopy.generalCallBtn}</span>
              </button>

              {portalTimeline.slice(0, 5).map((entry) => {
                const selected = activeFocus?.threatId === entry.id;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => handleSelectAlertContext(entry)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-colors ${
                      selected
                        ? "bg-saffron-brand text-white"
                        : "text-ink hover:bg-saffron-tint/40"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2 font-bold">
                      <SourceIcon
                        source={entry.portal}
                        className="h-3.5 w-3.5 shrink-0"
                      />
                      <span className="truncate">{entry.title}</span>
                    </span>
                    <span
                      className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${
                        selected
                          ? "bg-white/20 text-white"
                          : "bg-subtle text-ink-secondary"
                      }`}
                    >
                      {entry.riskScore}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <div className="flex items-center rounded-xl bg-subtle p-0.5">
            <button
              type="button"
              onClick={() => setActiveTab("companion")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                activeTab === "companion"
                  ? "bg-indigo-brand text-white shadow-2xs"
                  : "text-ink-secondary hover:text-ink"
              }`}
            >
              <Mic className="h-3.5 w-3.5" />
              <span>{vCopy.companionTabLabel}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("timeline")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                activeTab === "timeline"
                  ? "bg-indigo-brand text-white shadow-2xs"
                  : "text-ink-secondary hover:text-ink"
              }`}
            >
              <History className="h-3.5 w-3.5" />
              <span>
                {vCopy.historyTabLabel} ({portalTimeline.length})
              </span>
            </button>
          </div>

          <Link
            href="/share-target"
            onClick={handleEndCall}
            title={vCopy.shareBtnLabel}
            className="hidden items-center gap-1 rounded-lg border border-border-warm bg-surface px-2 py-1 text-[11px] font-bold text-indigo-brand hover:bg-indigo-tint/40 sm:inline-flex"
          >
            <Share2 className="h-3 w-3 text-saffron-brand" />
            <span>{vCopy.shareBtnLabel}</span>
          </Link>

          <button
            type="button"
            onClick={() => {
              setActiveTab("companion");
              setEmergencyActive((v) => !v);
            }}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-extrabold transition-colors ${
              emergencyActive
                ? "border-red-600 bg-red-600 text-white"
                : "border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
            }`}
          >
            <Siren className="h-3 w-3" />
            <span>{vCopy.sosShortLabel}</span>
          </button>

          {turns.length > 0 && activeTab === "companion" && (
            <button
              type="button"
              onClick={() => void clearHistory()}
              title={vCopy.clearBtnLabel}
              className="rounded-lg p-1.5 text-ink-muted hover:bg-red-50 hover:text-red-700"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {schemaPending && (
        <div className="border-b border-amber-200 bg-amber-50 px-5 py-1.5 text-[11px] font-medium text-amber-950">
          Run{" "}
          <code className="font-mono">
            supabase/migrations/005_phase5_safety_bot.sql
          </code>{" "}
          in Supabase SQL Editor to persist bot history across refreshes.
        </div>
      )}

      {/* Pinned Golden-Hour 1930 Emergency Card (Always Visible Across Companion & Timeline Tabs) */}
      {emergencyActive && (
        <div
          role="region"
          aria-label={vCopy.emergencyTitle}
          className="mx-3 mt-2 shrink-0 space-y-2 rounded-2xl border-2 border-red-300 bg-red-50 p-3 shadow-sm sm:mx-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2 text-xs font-extrabold text-red-900 sm:text-sm">
              <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />
              <span className="truncate">{vCopy.emergencyTitle}</span>
            </div>
            <button
              type="button"
              onClick={() => setEmergencyActive(false)}
              aria-label="Close emergency actions"
              className="shrink-0 rounded-lg p-1 text-red-700 hover:bg-red-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href="tel:1930"
              className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-red-700 px-3 py-2 text-xs font-extrabold text-white hover:bg-red-800"
            >
              <Phone className="h-3.5 w-3.5 shrink-0" />
              <span>{vCopy.dial1930Btn}</span>
            </a>
            <button
              type="button"
              disabled={sosSending || sosConfirmed}
              onClick={() => void handleTriggerCallSos()}
              className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-red-300 bg-white px-3 py-2 text-xs font-extrabold text-red-900 hover:bg-red-100 disabled:opacity-65"
            >
              <Siren className="h-3.5 w-3.5 shrink-0 text-red-600" />
              <span>
                {sosConfirmed
                  ? vCopy.sosSentSuccess
                  : sosSending
                    ? "Sending..."
                    : vCopy.sendSosFamilyBtn}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 1: UNIFIED LIVING COMPANION (PINNED CALL BAR + BOUNDED SCROLL CHAT + PINNED INPUT) */}
      {activeTab === "companion" && (
        <>
          {/* Compact Pinned Sunlit Living Voice Stage */}
          <div
            className={`mx-2 mt-1.5 shrink-0 rounded-2xl border p-2 shadow-2xs transition-colors sm:mx-4 sm:mt-2.5 sm:p-3 ${
              clipRecording
                ? "border-emerald-300 bg-gradient-to-r from-emerald-50 via-surface to-emerald-50 text-emerald-950"
                : studioMode === "speaking"
                  ? "border-saffron-brand/45 bg-gradient-to-r from-saffron-tint/75 via-surface to-amber-50 text-ink"
                  : "border-amber-200/80 bg-gradient-to-r from-amber-50/90 via-surface to-indigo-tint/45 text-ink"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              {/* Left: Orb + Spectrum Bars + Live State */}
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <div className="relative flex h-12 w-12 shrink-0 items-center justify-center">
                  {(clipRecording || speakingId || sending || audioPreparing) && (
                    <span
                      aria-hidden="true"
                      style={
                        clipRecording
                          ? { transform: `scale(${1 + micLevel / 130})` }
                          : undefined
                      }
                      className={`absolute inset-0 rounded-full ${
                        clipRecording
                          ? "bg-emerald-400/35 transition-transform duration-75"
                          : studioMode === "speaking"
                            ? "animate-pulse bg-saffron-brand/30"
                            : "animate-pulse bg-indigo-brand/20"
                      }`}
                    />
                  )}
                  <button
                    type="button"
                    disabled={sending}
                    onClick={() => {
                      if (clipRecording) {
                        finishCallRecording(false);
                      } else {
                        void startCallRecording();
                      }
                    }}
                    aria-label={
                      clipRecording ? vCopy.sendVoiceBtn : vCopy.tapToSpeak
                    }
                    className={`relative z-10 flex h-11 w-11 items-center justify-center rounded-full shadow-md transition-transform active:scale-95 disabled:opacity-60 ${
                      clipRecording
                        ? "bg-emerald-600 text-white hover:bg-emerald-700"
                        : "bg-saffron-brand text-white hover:bg-amber-600"
                    }`}
                  >
                    {clipRecording ? (
                      <Check className="h-5 w-5 stroke-[2.5]" />
                    ) : (
                      <Mic className="h-5 w-5" />
                    )}
                  </button>
                </div>

                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <AudioEqualizerBars
                      mode={studioMode}
                      micLevel={micLevel}
                    />
                    <span className="truncate text-xs font-extrabold text-ink sm:text-sm">
                      {statusHeadline}
                    </span>
                  </div>

                  {livePreviewText ? (
                    <p className="truncate text-xs font-semibold text-emerald-800">
                      &ldquo;{livePreviewText}&rdquo;
                    </p>
                  ) : ttsProviderLabel &&
                    (speakingId || ttsProviderLabel.includes("Fallback")) ? (
                    <p className="truncate text-[11px] font-medium text-indigo-brand">
                      {ttsProviderLabel}
                    </p>
                  ) : ttsProviderLabel ? (
                    <p className="truncate text-[11px] font-medium text-emerald-800">
                      Voice ready • {ttsProviderLabel}
                    </p>
                  ) : (
                    <p className="hidden truncate text-[11px] text-ink-secondary sm:block">
                      {language === "mr"
                        ? "मराठी, हिंदी किंवा इंग्लिशमध्ये थेट बोला किंवा खाली टाइप करा"
                        : language === "hi"
                          ? "हिंदी, मराठी या अंग्रेज़ी में सीधे बोलें या नीचे लिखें"
                          : "Speak naturally or type below — EN / HI / MR auto-switches"}
                    </p>
                  )}

                  {micError && (
                    <p className="text-[11px] font-semibold text-red-700">
                      {micError}
                    </p>
                  )}
                </div>
              </div>

              {/* Right: Quick Call Controls */}
              <div className="flex shrink-0 items-center gap-1.5">
                {clipRecording ? (
                  <>
                    <button
                      type="button"
                      onClick={() => finishCallRecording(false)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-extrabold text-white shadow-xs hover:bg-emerald-700"
                    >
                      <Check className="h-4 w-4" />
                      <span>{vCopy.sendVoiceBtn}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => finishCallRecording(true)}
                      className="inline-flex h-9 items-center gap-1 rounded-xl border border-border-warm bg-surface px-3 text-xs font-bold text-ink hover:bg-subtle"
                    >
                      <X className="h-4 w-4" />
                      <span>{vCopy.cancelVoiceBtn}</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={sending}
                    onClick={() => void startCallRecording()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-indigo-brand px-3.5 text-xs font-extrabold text-white shadow-xs hover:bg-indigo-soft disabled:opacity-60"
                  >
                    <Mic className="h-3.5 w-3.5 text-saffron-bright" />
                    <span>{vCopy.tapToSpeak}</span>
                  </button>
                )}

                {(speakingId || audioPreparing) && (
                  <button
                    type="button"
                    onClick={stopAudioPlayback}
                    className="inline-flex h-9 items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-bold text-red-700 hover:bg-red-100"
                  >
                    <VolumeX className="h-4 w-4" />
                    <span className="hidden sm:inline">{vCopy.stopAudio}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Bounded Internal Scroll Feed (Starts Anchored at Bottom, Scrolls UP Naturally!) */}
          <div
            ref={chatScrollRef}
            className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-canvas px-4 py-3.5"
          >
            {displayTurns.map((turn, index) => {
              const isLatestBot =
                turn.sender === "bot" && index === displayTurns.length - 1;
              return (
                <div
                  key={turn.id}
                  className={`flex ${
                    turn.sender === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-2xs ${
                      turn.sender === "user"
                        ? "bg-indigo-brand text-white"
                        : isLatestBot
                          ? "border-2 border-saffron-brand/40 bg-surface text-ink"
                          : "border border-border-warm bg-surface text-ink"
                    }`}
                  >
                    <p className="whitespace-pre-line">{turn.text}</p>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      {turn.sender === "bot" && (
                        <button
                          type="button"
                          onClick={() => {
                            if (speakingId === turn.id) {
                              stopAudioPlayback();
                            } else {
                              void speakTurn(
                                turn.id,
                                turn.spokenSummary || turn.text,
                                turn.lang
                              );
                            }
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-subtle px-2.5 py-1 text-xs font-bold text-indigo-brand hover:bg-indigo-tint"
                        >
                          {speakingId === turn.id ? (
                            <VolumeX className="h-3.5 w-3.5 text-red-700" />
                          ) : (
                            <Volume2 className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {speakingId === turn.id
                              ? vCopy.stopAudio
                              : script.listenLabel}
                          </span>
                        </button>
                      )}
                      {turn.createdAt && (
                        <span
                          className={`text-[10px] ${
                            turn.sender === "user"
                              ? "text-indigo-100"
                              : "text-ink-muted"
                          }`}
                        >
                          {formatMessageTime(turn.createdAt)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {sending && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 rounded-2xl border border-border-warm bg-surface px-4 py-2.5 text-xs font-semibold text-ink-secondary">
                  <span className="h-2 w-2 animate-ping rounded-full bg-saffron-brand" />
                  <span>{vCopy.stateThinking}</span>
                </div>
              </div>
            )}
          </div>

          {/* Pinned Bottom Quick Chips Strip + Always-Accessible Text Input */}
          <div className="shrink-0 border-t border-border-warm bg-surface">
            {visiblePrompts.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto border-b border-border-warm/60 bg-canvas/70 px-3.5 py-2 sm:px-4">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-saffron-brand" />
                <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                  {promptSectionLabel}:
                </span>
                {visiblePrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={sending}
                    onClick={() => {
                      unlockPlaybackAudio();
                      void sendQuestion(prompt);
                    }}
                    className="shrink-0 rounded-full border border-border-warm bg-surface px-3 py-1 text-xs font-semibold text-ink shadow-2xs transition-colors hover:border-indigo-brand/40 hover:bg-indigo-tint/45 disabled:opacity-60"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                unlockPlaybackAudio();
                void sendQuestion(input);
              }}
              className="flex items-center gap-2 px-3.5 py-2.5 sm:px-4"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={script.inputPlaceholder}
                className="h-10 flex-1 rounded-xl border border-border-warm bg-canvas px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-indigo-brand focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label="Send"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-brand text-white hover:bg-indigo-soft disabled:opacity-55"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </>
      )}

      {/* TAB 2: 4-PORTAL TIMELINE */}
      {activeTab === "timeline" && (
        <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto bg-canvas p-4 sm:p-5">
          {portalTimeline.length === 0 ? (
            <div className="rounded-2xl border border-border-warm bg-surface p-6 text-center text-xs text-ink-secondary">
              No threats recorded across Message, QR, Call, or Email portals yet.
            </div>
          ) : (
            portalTimeline.map((entry) => {
              const isUnknown = isUnknownCallerRecord({
                scamCategory: entry.category,
                title: entry.title,
              });
              return (
              <div
                key={entry.id}
                className="space-y-2 rounded-2xl border border-border-warm bg-surface p-4 shadow-2xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-subtle text-indigo-brand">
                      <SourceIcon source={entry.portal} className="h-3.5 w-3.5" />
                    </span>
                    <RiskBadge
                      level={entry.riskLevel}
                      score={entry.riskScore}
                      unknown={isUnknown}
                    />
                    {isUnknown ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                        {pickText(UNKNOWN_CALLER_LABEL, language)}
                      </span>
                    ) : (
                      <StatusPill status={entry.status} />
                    )}
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-muted">
                    <Clock className="h-3 w-3" />
                    {entry.dateTimeIst}
                  </span>
                </div>

                <div className="text-sm font-extrabold text-ink">
                  {entry.title}
                </div>
                {entry.snippet && (
                  <p className="line-clamp-2 font-mono text-[11px] text-ink-secondary">
                    {entry.snippet}
                  </p>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleSelectAlertContext(entry)}
                    className="inline-flex items-center gap-1 rounded-lg bg-saffron-tint px-3 py-1.5 text-xs font-bold text-amber-950 hover:bg-amber-200"
                  >
                    <Volume2 className="h-3.5 w-3.5 text-saffron-brand" />
                    <span>{vCopy.hearExplanationBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleEndCall();
                      openThreatDrawer(entry.id);
                    }}
                    className="rounded-lg border border-border-warm bg-canvas px-3 py-1.5 text-xs font-bold text-indigo-brand hover:bg-indigo-tint/40"
                  >
                    {vCopy.inspectAlertBtn}
                  </button>
                </div>
              </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

export function HelplineDrawer() {
  const { helplineOpen, closeHelpline, language } = useUnityVault();

  if (!helplineOpen) return null;

  return (
    <div
      onClick={closeHelpline}
      className="fixed inset-0 z-50 flex items-end justify-center bg-indigo-brand/45 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={HELPLINE_SAMPLE_SCRIPT[language].title}
    >
      <SafetyHelplineWorkspace variant="drawer" onClose={closeHelpline} />
    </div>
  );
}
