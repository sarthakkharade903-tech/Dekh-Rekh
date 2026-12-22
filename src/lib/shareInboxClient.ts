export interface PendingSharePayload {
  title: string;
  text: string;
  url: string;
  files: File[];
  receivedAt: number;
}

const SHARE_DB_NAME = "dekh-rekh-share-db";
const SHARE_STORE_NAME = "pending-shares";

function openDb(): Promise<IDBDatabase> {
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

export async function consumePendingShareFromIdb(): Promise<PendingSharePayload | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return null;
  }

  try {
    const db = await openDb();
    const record = await new Promise<{
      title?: string;
      text?: string;
      url?: string;
      files?: Array<{
        name: string;
        type: string;
        buffer: ArrayBuffer;
      }>;
      receivedAt?: number;
    } | null>((resolve, reject) => {
      const tx = db.transaction(SHARE_STORE_NAME, "readwrite");
      const store = tx.objectStore(SHARE_STORE_NAME);
      const getReq = store.get("latest");
      getReq.onsuccess = () => {
        const res = getReq.result ?? null;
        if (res) {
          store.delete("latest");
        }
        resolve(res);
      };
      getReq.onerror = () => reject(getReq.error);
    });

    if (!record) return null;

    const files = (record.files ?? []).map(
      (f) => new File([f.buffer], f.name, { type: f.type })
    );

    return {
      title: record.title || "",
      text: record.text || "",
      url: record.url || "",
      files,
      receivedAt: record.receivedAt || Date.now(),
    };
  } catch {
    return null;
  }
}
