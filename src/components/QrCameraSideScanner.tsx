"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BrowserQRCodeReader, type IScannerControls } from "@zxing/browser";
import { Camera, CameraOff, Loader2 } from "lucide-react";

export function QrCameraSideScanner({
  onDecoded,
  autoStart = false,
  onClose,
}: {
  onDecoded: (decodedText: string) => void;
  autoStart?: boolean;
  onClose?: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const [active, setActive] = useState(false);
  const [initializing, setInitializing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    try {
      controlsRef.current?.stop();
    } catch {
      // ignore cleanup errors
    }
    controlsRef.current = null;
    setActive(false);
    setInitializing(false);
  }, []);

  const startCamera = useCallback(async () => {
    setErrorMsg(null);
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setErrorMsg(
        "Live camera scanning requires Chrome/Edge on localhost or an HTTPS URL."
      );
      return;
    }

    setInitializing(true);
    setActive(true);
    await new Promise((r) => setTimeout(r, 80));

    if (!videoRef.current) {
      stopCamera();
      return;
    }

    const reader = new BrowserQRCodeReader();
    let handled = false;

    const handleResult = (resText: string) => {
      if (handled) return;
      handled = true;
      stopCamera();
      onDecoded(resText);
    };

    try {
      const controls = await reader.decodeFromConstraints(
        { video: { facingMode: { ideal: "environment" } } },
        videoRef.current,
        (result) => {
          const text = result?.getText()?.trim();
          if (text) {
            handleResult(text);
          }
        }
      );
      controlsRef.current = controls;
      setInitializing(false);
    } catch {
      try {
        const controls = await reader.decodeFromConstraints(
          { video: true },
          videoRef.current,
          (result) => {
            const text = result?.getText()?.trim();
            if (text) {
              handleResult(text);
            }
          }
        );
        controlsRef.current = controls;
        setInitializing(false);
      } catch (err) {
        stopCamera();
        setErrorMsg(
          err instanceof Error
            ? `Camera unavailable: ${err.message}`
            : "Camera permission denied or no webcam found."
        );
      }
    }
  }, [onDecoded, stopCamera]);

  useEffect(() => {
    if (autoStart) {
      const t = setTimeout(() => {
        void startCamera();
      }, 0);
      return () => {
        clearTimeout(t);
        stopCamera();
      };
    }
    return () => {
      stopCamera();
    };
  }, [autoStart, startCamera, stopCamera]);

  return (
    <div className="space-y-2.5 rounded-2xl border border-indigo-brand/25 bg-canvas p-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-indigo-brand">
          <Camera className="h-4 w-4 text-saffron-brand" />
          <span>
            {initializing
              ? "Starting camera..."
              : active
                ? "Point camera at printed QR or screen"
                : "Camera Ready"}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {!active ? (
            <button
              type="button"
              onClick={() => void startCamera()}
              className="inline-flex items-center gap-1 rounded-lg bg-indigo-brand px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-soft"
            >
              <Camera className="h-3.5 w-3.5" />
              <span>Retry Camera</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose?.();
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100"
          >
            <CameraOff className="h-3.5 w-3.5" />
            <span>Close Camera</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800">
          {errorMsg}
        </div>
      )}

      {active && (
        <div className="relative overflow-hidden rounded-xl border border-indigo-brand/25 bg-black">
          <video
            ref={videoRef}
            muted
            playsInline
            className="max-h-56 w-full object-cover"
          />
          {initializing && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-xs font-semibold text-white">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Opening lens...
            </div>
          )}
          <div className="pointer-events-none absolute inset-x-0 bottom-2 text-center">
            <span className="rounded-full bg-black/70 px-3 py-1 text-[11px] font-semibold text-white">
              Auto-stops &amp; checks risk immediately on scan
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
