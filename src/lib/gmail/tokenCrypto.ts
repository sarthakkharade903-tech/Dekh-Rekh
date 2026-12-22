import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

function getDerivedKey(purpose: string): Buffer {
  const secret =
    process.env.GMAIL_TOKEN_ENCRYPTION_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.VAPID_PRIVATE_KEY?.trim();

  if (!secret) {
    throw new Error(
      "Missing GMAIL_TOKEN_ENCRYPTION_KEY or SUPABASE_SERVICE_ROLE_KEY for server token encryption."
    );
  }

  return createHash("sha256").update(`${purpose}:${secret}`).digest();
}

export function encryptServerSecret(plaintext: string): string {
  const key = getDerivedKey("gmail-oauth-token");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return [
    iv.toString("base64url"),
    tag.toString("base64url"),
    encrypted.toString("base64url"),
  ].join(".");
}

export function decryptServerSecret(ciphertext: string): string {
  const parts = ciphertext.split(".");
  if (parts.length !== 3) {
    throw new Error("Invalid encrypted token format");
  }
  const [ivB64, tagB64, dataB64] = parts;
  const key = getDerivedKey("gmail-oauth-token");
  const iv = Buffer.from(ivB64, "base64url");
  const tag = Buffer.from(tagB64, "base64url");
  const encrypted = Buffer.from(dataB64, "base64url");

  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  const plain = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  return plain.toString("utf8");
}

export function signOAuthState(payload: {
  userId: string;
  nonce: string;
  issuedAt: number;
}): string {
  const key = getDerivedKey("gmail-oauth-state");
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = createHmac("sha256", key).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyOAuthState(
  token: string
): { userId: string; nonce: string; issuedAt: number } | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const key = getDerivedKey("gmail-oauth-state");
    const expectedSig = createHmac("sha256", key)
      .update(encoded)
      .digest("base64url");

    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (
      sigBuf.length !== expBuf.length ||
      !timingSafeEqual(sigBuf, expBuf)
    ) {
      return null;
    }

    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as { userId?: string; nonce?: string; issuedAt?: number };

    if (
      !parsed.userId ||
      !parsed.nonce ||
      typeof parsed.issuedAt !== "number"
    ) {
      return null;
    }

    // Expire state after 15 minutes
    if (Date.now() - parsed.issuedAt > 15 * 60 * 1000) {
      return null;
    }

    return {
      userId: parsed.userId,
      nonce: parsed.nonce,
      issuedAt: parsed.issuedAt,
    };
  } catch {
    return null;
  }
}
