import jsQR from "jsqr";

function tryDecodeCanvas(
  img: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  targetSize: number
): string | null {
  const canvas = document.createElement("canvas");
  canvas.width = targetSize;
  canvas.height = Math.max(1, Math.round((targetSize * sh) / sw));
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const hit = jsQR(imageData.data, imageData.width, imageData.height, {
    inversionAttempts: "attemptBoth",
  });
  return hit?.data?.trim() || null;
}

/**
 * Decodes QR payload text directly from an uploaded PNG/JPEG/WEBP image in browser memory.
 * Tries both the full frame and a center crop (common in Google Pay / PhonePe screenshots).
 */
export async function decodeQrFromImageFile(
  file: File
): Promise<string | null> {
  if (typeof window === "undefined" || !file.type.startsWith("image/")) {
    return null;
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Image load failed"));
      el.src = objectUrl;
    });

    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) return null;

    // 1. Full image pass (scaled up to 1000px wide for crisp module edges)
    const full = tryDecodeCanvas(img, 0, 0, w, h, Math.min(1100, Math.max(600, w)));
    if (full) return full;

    // 2. Center 72% crop pass (handles tall mobile screenshots of payment apps)
    const cropW = Math.round(w * 0.72);
    const cropH = Math.round(Math.min(h, w * 0.95));
    const sx = Math.round((w - cropW) / 2);
    const sy = Math.round((h - cropH) / 2);
    return tryDecodeCanvas(img, sx, sy, cropW, cropH, 900);
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
