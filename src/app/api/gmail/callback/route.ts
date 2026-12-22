import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { OAUTH_STATE_COOKIE } from "@/app/api/gmail/connect/route";
import {
  exchangeCodeForTokens,
  fetchGmailProfile,
  getGoogleOAuthConfig,
  loadAndDecryptGmailRefreshToken,
  saveEncryptedGmailConnection,
  startGmailWatch,
} from "@/lib/gmail/client";
import { verifyOAuthState } from "@/lib/gmail/tokenCrypto";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const stateToken = url.searchParams.get("state") || "";
  const oauthError = url.searchParams.get("error");

  const redirectWithStatus = (status: string) => {
    const dest = new URL(`/tools/email-monitoring?gmail=${encodeURIComponent(status)}`, url.origin);
    const res = NextResponse.redirect(dest);
    res.cookies.delete(OAUTH_STATE_COOKIE);
    return res;
  };

  if (oauthError) {
    return redirectWithStatus(
      oauthError === "access_denied" ? "denied" : `oauth_${oauthError}`
    );
  }

  if (!code || !stateToken) {
    return redirectWithStatus("invalid_callback");
  }

  try {
    const cookieStore = await cookies();
    const expectedNonce = cookieStore.get(OAUTH_STATE_COOKIE)?.value;
    const verified = verifyOAuthState(stateToken);

    if (!verified || !expectedNonce || verified.nonce !== expectedNonce) {
      return redirectWithStatus("invalid_state");
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user || user.id !== verified.userId) {
      return redirectWithStatus("session_mismatch");
    }

    const config = getGoogleOAuthConfig(request.url);
    if (!config) {
      return redirectWithStatus("missing_config");
    }

    const tokens = await exchangeCodeForTokens(code, config);
    const existing = await loadAndDecryptGmailRefreshToken(user.id).catch(
      () => null
    );
    const refreshToken = tokens.refreshToken || existing?.refreshToken;

    if (!refreshToken) {
      return redirectWithStatus("missing_refresh_token");
    }

    const profile = await fetchGmailProfile(tokens.accessToken);

    let historyId = profile.historyId;
    let watchExpiration: string | null = null;
    const topicName = process.env.GMAIL_PUBSUB_TOPIC?.trim();
    if (topicName) {
      const watch = await startGmailWatch(tokens.accessToken, topicName).catch(
        () => null
      );
      if (watch) {
        historyId = watch.historyId;
        watchExpiration = watch.expirationIso;
      }
    }

    await saveEncryptedGmailConnection({
      userId: user.id,
      gmailAddress: profile.emailAddress,
      refreshToken,
      historyId,
      watchExpiration,
    });

    return redirectWithStatus("connected");
  } catch (err) {
    const msg =
      err instanceof Error && err.message.includes("006_phase6")
        ? "schema_pending"
        : "callback_error";
    return redirectWithStatus(msg);
  }
}
