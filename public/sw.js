/* Dekh-Rekh Service Worker: Share Target + Web Push + Safe Offline Fallback */

const SHELL_CACHE_NAME = "dekh-rekh-shell-v2";
const SHELL_ASSETS = [
  "/offline.html",
  "/icon-192.png",
  "/icon-512.png",
  "/badge-72.png",
  "/shield-icon.svg",
];

const SHARE_DB_NAME = "dekh-rekh-share-db";
const SHARE_STORE_NAME = "pending-shares";

function openShareDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(SHARE_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(SHARE_STORE_NAME)) {
        db.createObjectStore(SHARE_STORE_NAME, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveSharedPayloadToIdb(payload) {
  const db = await openShareDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SHARE_STORE_NAME, "readwrite");
    const store = tx.objectStore(SHARE_STORE_NAME);
    store.put({ id: "latest", ...payload });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_ASSETS))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("dekh-rekh-") && k !== SHELL_CACHE_NAME)
            .map((k) => caches.delete(k))
        )
      )
      .catch(() => {})
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  // 1. Intercept Android / Chrome Web Share Target POST payload
  if (url.pathname === "/share-target" && event.request.method === "POST") {
    event.respondWith(
      (async () => {
        try {
          const formData = await event.request.formData();
          const title = String(formData.get("title") || "");
          const text = String(formData.get("text") || "");
          const sharedUrl = String(formData.get("url") || "");
          const rawFiles = formData.getAll("files");

          const serializedFiles = [];
          for (const item of rawFiles.slice(0, 3)) {
            if (item && typeof item.arrayBuffer === "function" && item.size > 0) {
              const buffer = await item.arrayBuffer();
              serializedFiles.push({
                name: item.name || "shared-file",
                type: item.type || "application/octet-stream",
                size: item.size,
                buffer,
              });
            }
          }

          await saveSharedPayloadToIdb({
            title,
            text,
            url: sharedUrl,
            files: serializedFiles,
            receivedAt: Date.now(),
          });

          return Response.redirect("/share-target?pending=1", 303);
        } catch {
          return Response.redirect("/share-target?error=share_read_failed", 303);
        }
      })()
    );
    return;
  }

  if (event.request.method !== "GET" || url.pathname.startsWith("/api/")) {
    return;
  }

  // 2. Network-first for HTML navigations with private-data safety (never cache user HTML!)
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).catch(async () => {
        const offlineFallback = await caches.match("/offline.html");
        return offlineFallback || Response.error();
      })
    );
    return;
  }

  // 3. Cache-first for precached static shell icons & offline page only
  if (SHELL_ASSETS.includes(url.pathname)) {
    event.respondWith(
      caches.match(event.request).then(
        (cached) =>
          cached ||
          fetch(event.request).then((networkRes) => {
            if (networkRes.ok) {
              const clone = networkRes.clone();
              void caches
                .open(SHELL_CACHE_NAME)
                .then((c) => c.put(event.request, clone))
                .catch(() => {});
            }
            return networkRes;
          })
      )
    );
  }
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
      icon: "/icon-192.png",
      badge: "/badge-72.png",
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
