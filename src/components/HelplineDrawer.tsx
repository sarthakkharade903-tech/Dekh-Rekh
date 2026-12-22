"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Clock,
  Headset,
  History,
  MessageSquare,
  Mic,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import { RiskBadge, SourceIcon, StatusPill } from "@/components/RiskBadge";
import { useUnityVault } from "@/components/UnityVaultProvider";
import { HELPLINE_SAMPLE_SCRIPT, LANGUAGE_LABELS } from "@/data/translations";
import type { Language, RiskLevel, ThreatSource, ThreatStatus } from "@/types/unityvault";

interface ChatTurn {
  id: string;
  sender: "bot" | "user";
  text: string;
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

const LANG_SPEECH_CODE: Record<Language, string> = {
  en: "en-IN",
  hi: "hi-IN",
  mr: "mr-IN",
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

export function HelplineDrawer() {
  const {
    helplineOpen,
    helplineContext,
    closeHelpline,
    language,
    setLanguage,
    openThreatDrawer,
  } = useUnityVault();

  const [activeTab, setActiveTab] = useState<"chat" | "timeline">("chat");
  const [input, setInput] = useState("");
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [portalTimeline, setPortalTimeline] = useState<PortalTimelineEntry[]>(
    []
  );
  const contextKey = `${helplineContext?.threatId ?? ""}|${helplineContext?.threatTitle ?? ""}|${language}`;
  const [apiSuggestedPrompts, setApiSuggestedPrompts] = useState<string[]>([]);
  const [chatFollowUpsState, setChatFollowUpsState] = useState<{
    key: string;
    questions: string[];
  } | null>(null);
  const chatFollowUps =
    chatFollowUpsState?.key === contextKey ? chatFollowUpsState.questions : null;
  const lastInitialSentRef = useRef<string | null>(null);
  const loadEpochRef = useRef(0);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const [listening, setListening] = useState(false);
  const [schemaPending, setSchemaPending] = useState(false);
  const [sending, setSending] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  useEffect(() => {
    if (!helplineOpen) return;
    let active = true;
    const epoch = ++loadEpochRef.current;
    (async () => {
      try {
        const params = new URLSearchParams({ lang: language });
        if (helplineContext?.threatId) {
          params.set("threatId", helplineContext.threatId);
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
          data.messages &&
          data.messages.length > 0
        ) {
          setTurns(
            data.messages.map((m) => ({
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
        // Fallback smoothly to workspace timeline
      }
    })();
    return () => {
      active = false;
    };
  }, [helplineOpen, helplineContext?.threatId, language]);

  useEffect(() => {
    if (!helplineOpen) return;
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [helplineOpen, turns.length, sending]);

  const sendQuestion = useCallback(
    async (
      promptText: string,
      overrideFocus?: {
        threatId?: string | null;
        portalSource?: ThreatSource | "general";
        threatTitle?: string;
        threatSnippet?: string;
      }
    ) => {
      const trimmed = promptText.trim();
      if (!trimmed || sending) return;

      loadEpochRef.current += 1;
      const tempUserId = `u-${Date.now()}`;
      setTurns((prev) => [
        ...prev,
        {
          id: tempUserId,
          sender: "user",
          text: trimmed,
          createdAt: new Date().toISOString(),
          portalSource:
            overrideFocus?.portalSource ??
            helplineContext?.portalSource ??
            "general",
        },
      ]);
      setInput("");
      setActiveTab("chat");
      setSending(true);

      try {
        const res = await fetch("/api/safety-bot", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            question: trimmed,
            language,
            portalSource:
              overrideFocus?.portalSource ??
              helplineContext?.portalSource ??
              "general",
            threatId:
              overrideFocus?.threatId !== undefined
                ? overrideFocus.threatId
                : (helplineContext?.threatId ?? null),
            threatTitle:
              overrideFocus?.threatTitle ?? helplineContext?.threatTitle,
            threatSnippet:
              overrideFocus?.threatSnippet ?? helplineContext?.threatSnippet,
          }),
        });
        const data = (await res.json()) as {
          reply?: string;
          followUpQuestions?: string[];
          provider?: string;
          schemaPending?: boolean;
          portalTimeline?: PortalTimelineEntry[];
        };
        if (data.schemaPending !== undefined) {
          setSchemaPending(data.schemaPending);
        }
        if (data.portalTimeline) {
          setPortalTimeline(data.portalTimeline);
        }
        if (data.followUpQuestions && data.followUpQuestions.length > 0) {
          setChatFollowUpsState({
            key: contextKey,
            questions: data.followUpQuestions,
          });
        }
        const replyText =
          data.reply || HELPLINE_SAMPLE_SCRIPT[language].replyFallback;

        setTurns((prev) => [
          ...prev,
          {
            id: `b-${Date.now()}`,
            sender: "bot",
            text: replyText,
            createdAt: new Date().toISOString(),
            provider: data.provider,
          },
        ]);
      } catch {
        setTurns((prev) => [
          ...prev,
          {
            id: `b-${Date.now()}`,
            sender: "bot",
            text: HELPLINE_SAMPLE_SCRIPT[language].replyFallback,
            createdAt: new Date().toISOString(),
          },
        ]);
      } finally {
        setSending(false);
      }
    },
    [contextKey, helplineContext, language, sending]
  );

  useEffect(() => {
    if (!helplineOpen) {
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
    helplineOpen,
    helplineContext?.initialQuestion,
    helplineContext?.threatId,
    sendQuestion,
  ]);

  if (!helplineOpen) return null;

  const script = HELPLINE_SAMPLE_SCRIPT[language];

  const activeScanFollowUps = helplineContext?.localizedFollowUps?.[language];
  const visiblePrompts =
    chatFollowUps && chatFollowUps.length > 0
      ? chatFollowUps
      : activeScanFollowUps && activeScanFollowUps.length > 0
        ? activeScanFollowUps
        : apiSuggestedPrompts.length > 0
          ? apiSuggestedPrompts
          : helplineContext?.threatTitle
            ? [
                `Is "${helplineContext.threatTitle}" risky or safe? Explain clearly.`,
                "How should I verify this officially without tapping links?",
                "What if a family member already responded to this?",
              ]
            : script.quickPrompts;

  const promptSectionLabel =
    chatFollowUps && chatFollowUps.length > 0
      ? language === "hi"
        ? "आगे पूछें (स्थिति के अनुसार)"
        : language === "mr"
          ? "पुढे विचारा (परिस्थितीनुसार)"
          : "Suggested Next Questions"
      : helplineContext?.threatTitle
        ? language === "hi"
          ? "इस जांच से जुड़े सवाल"
          : language === "mr"
            ? "या तपासणीशी संबंधित प्रश्न"
            : "Questions For This Check"
        : portalTimeline.length > 0
          ? language === "hi"
            ? "आपके हाल के 4-पोर्टल इतिहास से"
            : language === "mr"
              ? "तुमच्या अलीकडील ४-पोर्टल नोंदींवरून"
              : "From Your 4-Portal History"
          : script.quickHeader;

  const startVoiceDictation = () => {
    if (typeof window === "undefined" || listening) return;
    const win = window as Window & {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
      };
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) {
      if (visiblePrompts[0]) void sendQuestion(visiblePrompts[0]);
      return;
    }
    try {
      const rec = new Rec();
      rec.lang = LANG_SPEECH_CODE[language];
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      setListening(true);
      rec.onresult = (ev) => {
        const transcript = ev.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) {
          setInput(transcript);
        }
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const greetingTurn: ChatTurn = {
    id: "greet",
    sender: "bot",
    text: helplineContext?.threatTitle
      ? `${script.greeting}\n\nActive Focus: "${helplineContext.threatTitle}"`
      : script.greeting,
  };

  const displayTurns = [greetingTurn, ...turns];

  const handleSpeak = (id: string, text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = LANG_SPEECH_CODE[language];
    utterance.rate = 0.94;
    utterance.onstart = () => setSpeakingId(id);
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    window.speechSynthesis.speak(utterance);
  };

  const clearHistory = async () => {
    loadEpochRef.current += 1;
    setTurns([]);
    await fetch("/api/safety-bot", { method: "DELETE" }).catch(() => {});
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-indigo-brand/45 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={script.title}
    >
      <div className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl bg-surface shadow-2xl sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between bg-indigo-brand px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-saffron-brand text-white">
              <Headset className="h-6 w-6" />
            </span>
            <div>
              <h2 className="text-base font-bold sm:text-lg">{script.title}</h2>
              <p className="text-xs text-indigo-100">
                {script.subtitle} • 4-Portal Memory ({portalTimeline.length})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {(["en", "hi", "mr"] as Language[]).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => setLanguage(lang)}
                className={`rounded-lg px-2 py-1 text-xs font-bold ${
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
              onClick={() => {
                if (typeof window !== "undefined" && "speechSynthesis" in window) {
                  window.speechSynthesis.cancel();
                }
                closeHelpline();
              }}
              aria-label="Close"
              className="ml-1 rounded-xl p-1.5 text-indigo-100 hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Mode Switcher: Live Chat vs 4-Portal Timeline Memory */}
        <div className="flex items-center justify-between gap-2 border-b border-border-warm bg-canvas px-4 py-2">
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab("chat")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                activeTab === "chat"
                  ? "bg-indigo-brand text-white"
                  : "text-ink-secondary hover:bg-subtle hover:text-ink"
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>AI Assistant</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("timeline")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                activeTab === "timeline"
                  ? "bg-indigo-brand text-white"
                  : "text-ink-secondary hover:bg-subtle hover:text-ink"
              }`}
            >
              <History className="h-3.5 w-3.5" />
              <span>4-Portal Timeline ({portalTimeline.length})</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/share-target"
              onClick={closeHelpline}
              className="inline-flex items-center gap-1 rounded-lg border border-border-warm bg-surface px-2.5 py-1 text-[11px] font-bold text-indigo-brand hover:bg-indigo-tint/40"
            >
              <Share2 className="h-3 w-3 text-saffron-brand" />
              <span>Share Inbox</span>
            </Link>
            {turns.length > 0 && activeTab === "chat" && (
              <button
                type="button"
                onClick={() => void clearHistory()}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-ink-muted hover:text-red-700"
              >
                <Trash2 className="h-3 w-3" />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>

        {/* Safety Boundary */}
        <div className="flex items-center gap-2 border-b border-border-warm bg-saffron-tint/70 px-5 py-2 text-xs font-semibold text-amber-950">
          <ShieldCheck className="h-4 w-4 shrink-0 text-saffron-brand" />
          <span>{script.safetyRule}</span>
        </div>

        {schemaPending && (
          <div className="border-b border-amber-200 bg-amber-50 px-5 py-2 text-[11px] font-medium text-amber-950">
            Run <code className="font-mono">supabase/migrations/005_phase5_safety_bot.sql</code> in Supabase SQL Editor to persist bot chat across refreshes (4-Portal Threat Timeline is already live!).
          </div>
        )}

        {/* Tab Body */}
        {activeTab === "chat" ? (
          <div className="flex-1 space-y-3 overflow-y-auto bg-canvas p-5">

            {displayTurns.map((turn) => (
              <div
                key={turn.id}
                className={`flex ${
                  turn.sender === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-xs ${
                    turn.sender === "user"
                      ? "bg-indigo-brand text-white"
                      : "border border-border-warm bg-surface text-ink"
                  }`}
                >
                  <p className="whitespace-pre-line">{turn.text}</p>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    {turn.sender === "bot" && (
                      <button
                        type="button"
                        onClick={() => handleSpeak(turn.id, turn.text)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-subtle px-2.5 py-1 text-xs font-semibold text-indigo-brand hover:bg-indigo-tint"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>
                          {speakingId === turn.id
                            ? script.speakingLabel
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
            ))}

            {sending && (
              <div className="flex justify-start">
                <div className="rounded-2xl border border-border-warm bg-surface px-4 py-2.5 text-xs font-semibold text-ink-secondary">
                  Checking 4-portal history & drafting calm guidance...
                </div>
              </div>
            )}

            {/* Dynamic Situation-Aware Prompts */}
            <div className="pt-2">
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                <Sparkles className="h-3.5 w-3.5 text-saffron-brand" />
                <span>{promptSectionLabel}</span>
              </div>
              <div className="flex flex-col gap-2">
                {visiblePrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={sending}
                    onClick={() => void sendQuestion(prompt)}
                    className="rounded-xl border border-border-warm bg-surface px-3.5 py-2.5 text-left text-sm font-medium text-ink transition-colors hover:border-indigo-brand/40 hover:bg-indigo-tint/40 disabled:opacity-60"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
            <div ref={messagesEndRef} />
          </div>
        ) : (
          <div className="flex-1 space-y-2.5 overflow-y-auto bg-canvas p-5">
            {portalTimeline.length === 0 ? (
              <div className="rounded-2xl border border-border-warm bg-surface p-6 text-center text-xs text-ink-secondary">
                No threats recorded across Message, QR, Call, or Email portals yet.
              </div>
            ) : (
              portalTimeline.map((entry) => (
                <div
                  key={entry.id}
                  className="space-y-2 rounded-2xl border border-border-warm bg-surface p-4 shadow-2xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-subtle text-indigo-brand">
                        <SourceIcon source={entry.portal} className="h-3.5 w-3.5" />
                      </span>
                      <RiskBadge level={entry.riskLevel} score={entry.riskScore} />
                      <StatusPill status={entry.status} />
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
                      onClick={() =>
                        void sendQuestion(
                          `Explain this ${entry.portal} alert from ${entry.dateTimeIst}: "${entry.title}". Was this dangerous and what should we remember?`,
                          {
                            threatId: entry.id,
                            portalSource: entry.portal,
                            threatTitle: entry.title,
                            threatSnippet: entry.snippet,
                          }
                        )
                      }
                      className="rounded-lg bg-saffron-tint px-3 py-1.5 text-xs font-bold text-amber-950 hover:bg-amber-200"
                    >
                      Ask Bot About This
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        closeHelpline();
                        openThreatDrawer(entry.id);
                      }}
                      className="rounded-lg border border-border-warm bg-canvas px-3 py-1.5 text-xs font-bold text-indigo-brand hover:bg-indigo-tint/40"
                    >
                      Inspect Full Alert
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendQuestion(input);
          }}
          className="flex items-center gap-2 border-t border-border-warm bg-surface px-4 py-3"
        >
          <button
            type="button"
            disabled={sending}
            onClick={startVoiceDictation}
            aria-label={listening ? "Listening..." : "Speak your question"}
            title={listening ? "Listening..." : "Speak your question"}
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-colors disabled:opacity-60 ${
              listening
                ? "border-saffron-brand bg-saffron-brand text-white"
                : "border-border-warm bg-subtle text-indigo-brand hover:bg-indigo-tint"
            }`}
          >
            <Mic className="h-5 w-5" />
          </button>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={script.inputPlaceholder}
            className="h-11 flex-1 rounded-xl border border-border-warm bg-canvas px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-indigo-brand focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            aria-label="Send"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-brand text-white hover:bg-indigo-soft disabled:opacity-55"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
