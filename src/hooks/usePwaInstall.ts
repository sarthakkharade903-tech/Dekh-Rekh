"use client";

import { useCallback, useState, useSyncExternalStore } from "react";

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

interface PwaSnapshot {
  canPrompt: boolean;
  isStandalone: boolean;
  isIosSafari: boolean;
}

const SERVER_SNAPSHOT: PwaSnapshot = {
  canPrompt: false,
  isStandalone: false,
  isIosSafari: false,
};

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let cachedSnapshot: PwaSnapshot = SERVER_SNAPSHOT;
const listeners = new Set<() => void>();
let initialized = false;

function computeSnapshot(): PwaSnapshot {
  if (typeof window === "undefined") return SERVER_SNAPSHOT;
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  const ua = navigator.userAgent || "";
  const isIos =
    /iphone|ipad|ipod/i.test(ua) &&
    !/crios|fxios|edgios/i.test(ua) &&
    !standalone;

  return {
    canPrompt: Boolean(deferredPrompt) && !standalone,
    isStandalone: standalone,
    isIosSafari: isIos,
  };
}

function updateSnapshot() {
  const next = computeSnapshot();
  if (
    next.canPrompt !== cachedSnapshot.canPrompt ||
    next.isStandalone !== cachedSnapshot.isStandalone ||
    next.isIosSafari !== cachedSnapshot.isIosSafari
  ) {
    cachedSnapshot = next;
    for (const listener of listeners) {
      listener();
    }
  }
}

function ensurePwaListeners() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  cachedSnapshot = computeSnapshot();

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    updateSnapshot();
  });

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    updateSnapshot();
  });

  try {
    const mq = window.matchMedia("(display-mode: standalone)");
    mq.addEventListener?.("change", updateSnapshot);
  } catch {
    // older browser
  }
}

function subscribe(callback: () => void) {
  ensurePwaListeners();
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

function getSnapshot(): PwaSnapshot {
  ensurePwaListeners();
  return cachedSnapshot;
}

export function usePwaInstall() {
  const snapshot = useSyncExternalStore(
    subscribe,
    getSnapshot,
    () => SERVER_SNAPSHOT
  );
  const [installBusy, setInstallBusy] = useState(false);

  const promptInstall = useCallback(async (): Promise<
    "accepted" | "dismissed" | "unavailable"
  > => {
    const evt = deferredPrompt;
    if (!evt) return "unavailable";
    setInstallBusy(true);
    try {
      await evt.prompt();
      const choice = await evt.userChoice;
      if (choice.outcome === "accepted") {
        deferredPrompt = null;
        updateSnapshot();
      }
      return choice.outcome;
    } catch {
      return "unavailable";
    } finally {
      setInstallBusy(false);
    }
  }, []);

  return {
    ...snapshot,
    installBusy,
    promptInstall,
  };
}
