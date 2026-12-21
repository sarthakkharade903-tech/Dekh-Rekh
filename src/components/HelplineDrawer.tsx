"use client";

import { useState } from "react";
import {
  Headset,
  Mic,
  Send,
  ShieldCheck,
  Volume2,
  X,
} from "lucide-react";
import { useUnityVault } from "@/components/UnityVaultProvider";
import { HELPLINE_SAMPLE_SCRIPT, LANGUAGE_LABELS } from "@/data/translations";
import type { Language } from "@/types/unityvault";

interface ChatTurn {
  id: string;
  sender: "bot" | "user";
  text: string;
}

const LANG_SPEECH_CODE: Record<Language, string> = {
  en: "en-IN",
  hi: "hi-IN",
  mr: "mr-IN",
};

export function HelplineDrawer() {
  const {
    helplineOpen,
    helplineContext,
    closeHelpline,
    language,
    setLanguage,
  } = useUnityVault();

  const [input, setInput] = useState("");
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [speaking, setSpeaking] = useState(false);

  if (!helplineOpen) return null;

  const script = HELPLINE_SAMPLE_SCRIPT[language];

  const displayTurns: ChatTurn[] = [
    {
      id: "greet",
      sender: "bot",
      text: helplineContext?.threatTitle
        ? `${script.greeting}\n\n"${helplineContext.threatTitle}" — ${script.sampleWarning}`
        : script.greeting,
    },
    ...turns,
  ];

  const handleSend = (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed) return;

    setTurns((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, sender: "user", text: trimmed },
      {
        id: `b-${Date.now() + 1}`,
        sender: "bot",
        text: script.replyFallback,
      },
    ]);
    setInput("");
  };

  const handleSpeakPreview = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = LANG_SPEECH_CODE[language];
    utterance.rate = 0.94;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-indigo-brand/45 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={script.title}
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-surface shadow-2xl sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between bg-indigo-brand px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-saffron-brand text-white">
              <Headset className="h-6 w-6" />
            </span>
            <div>
              <h2 className="text-lg font-bold">{script.title}</h2>
              <p className="text-xs text-indigo-100">{script.subtitle}</p>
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

        {/* Safety Boundary */}
        <div className="flex items-center gap-2 border-b border-border-warm bg-saffron-tint/70 px-5 py-2.5 text-xs font-semibold text-amber-950">
          <ShieldCheck className="h-4 w-4 shrink-0 text-saffron-brand" />
          <span>{script.safetyRule}</span>
        </div>

        {/* Messages */}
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
                {turn.sender === "bot" && (
                  <button
                    type="button"
                    onClick={() => handleSpeakPreview(turn.text)}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-subtle px-2.5 py-1 text-xs font-semibold text-indigo-brand hover:bg-indigo-tint"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>
                      {speaking ? script.speakingLabel : script.listenLabel}
                    </span>
                  </button>
                )}
              </div>
            </div>
          ))}

          {/* Quick Tap Prompts */}
          <div className="pt-2">
            <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
              {script.quickHeader}
            </div>
            <div className="flex flex-col gap-2">
              {script.quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => handleSend(prompt)}
                  className="rounded-xl border border-border-warm bg-surface px-3.5 py-2.5 text-left text-sm font-medium text-ink transition-colors hover:border-indigo-brand/40 hover:bg-indigo-tint/40"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend(input);
          }}
          className="flex items-center gap-2 border-t border-border-warm bg-surface px-4 py-3"
        >
          <button
            type="button"
            onClick={() => handleSend(script.quickPrompts[0])}
            aria-label="Voice prompt"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border-warm bg-subtle text-indigo-brand hover:bg-indigo-tint"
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
            aria-label="Send"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-brand text-white hover:bg-indigo-soft"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
