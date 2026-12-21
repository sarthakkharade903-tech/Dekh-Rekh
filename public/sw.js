/* Dekh-Rekh Web Push Service Worker */

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let payload = {
    title: "Dekh-Rekh Scam Alert",
    body: "Suspicious activity detected. Open Dekh-Rekh to inspect.",
    url: "/",
    threatId: null,
    riskLevel: "high",
    requireInteraction: false,
    tag: "dekh-rekh-alert",
    callUrl: null,
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      const text = event.data.text();
      if (text) payload.body = text;
    }
  }

  const actions = [{ action: "inspect", title: "Inspect Alert" }];
  if (payload.callUrl) {
    actions.push({ action: "call-family", title: "Call Now" });
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "/shield-icon.svg",
      badge: "/shield-icon.svg",
      tag: payload.tag || (payload.threatId ? `threat-${payload.threatId}` : "dekh-rekh"),
      renotify: true,
      requireInteraction: Boolean(payload.requireInteraction),
      data: {
        url: payload.url || "/",
        callUrl: payload.callUrl || null,
        threatId: payload.threatId || null,
      },
      actions,
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const targetUrl =
    event.action === "call-family" && data.callUrl
      ? data.callUrl
      : data.url || "/";

  event.waitUntil(
    (async () => {
      if (targetUrl.startsWith("tel:")) {
        await self.clients.openWindow(targetUrl);
        return;
      }

      const fullTargetUrl = new URL(targetUrl, self.location.origin).href;
      const clientList = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });

      for (const client of clientList) {
        if (
          client.url.startsWith(self.location.origin) &&
          "focus" in client
        ) {
          if ("navigate" in client) {
            await client.navigate(fullTargetUrl).catch(() => {});
          }
          await client.focus();
          return;
        }
      }

      await self.clients.openWindow(fullTargetUrl);
    })()
  );
});
