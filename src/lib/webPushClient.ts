function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isWebPushSupportedInBrowser(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export async function getBrowserPushEndpoint(): Promise<string | null> {
  if (!isWebPushSupportedInBrowser()) return null;
  try {
    const reg = await navigator.serviceWorker.getRegistration("/");
    if (!reg) return null;
    const sub = await reg.pushManager.getSubscription();
    return sub?.endpoint ?? null;
  } catch {
    return null;
  }
}

export async function subscribeBrowserToWebPush(
  vapidPublicKey: string
): Promise<{
  ok: boolean;
  error?: string;
  schemaPending?: boolean;
  permission?: NotificationPermission;
}> {
  if (!isWebPushSupportedInBrowser()) {
    return {
      ok: false,
      error:
        "Push notifications require Chrome/Edge on localhost or an HTTPS URL.",
    };
  }

  let permission = Notification.permission;
  if (permission === "default") {
    permission = await Notification.requestPermission();
  }

  if (permission !== "granted") {
    return {
      ok: false,
      permission,
      error:
        "Browser notification permission is blocked. Allow notifications in Chrome/Edge site settings.",
    };
  }

  const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  await navigator.serviceWorker.ready;

  let subscription = await reg.pushManager.getSubscription();
  if (!subscription) {
    subscription = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
    });
  }

  const subJson = subscription.toJSON();
  const res = await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(subJson),
  });
  const data = (await res.json()) as {
    error?: string;
    schemaPending?: boolean;
  };

  if (!res.ok) {
    return {
      ok: false,
      permission,
      schemaPending: data.schemaPending,
      error: data.error || "Failed to save push subscription.",
    };
  }

  return { ok: true, permission };
}

export async function unsubscribeBrowserWebPush(): Promise<boolean> {
  if (!isWebPushSupportedInBrowser()) return true;
  try {
    const reg = await navigator.serviceWorker.getRegistration("/");
    const sub = await reg?.pushManager.getSubscription();
    const endpoint = sub?.endpoint;
    if (sub) {
      await sub.unsubscribe();
    }
    await fetch("/api/push/subscribe", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ endpoint }),
    });
    return true;
  } catch {
    return false;
  }
}
