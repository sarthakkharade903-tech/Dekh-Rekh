import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { getGoogleOAuthConfig } from "@/lib/gmail/client";
import { signOAuthState } from "@/lib/gmail/tokenCrypto";
import { createClient } from "@/lib/supabase/server";

export const OAUTH_STATE_COOKIE = "dekh_rekh_gmail_oauth";

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.redirect(new URL("/login", request.url));
    }

    const config = getGoogleOAuthConfig(request.url);
    if (!config) {
      return NextResponse.redirect(
        new URL("/tools/email-monitoring?gmail=missing_config", request.url)
      );
    }

    const nonce = randomBytes(16).toString("hex");
    const signedState = signOAuthState({
      userId: user.id,
      nonce,
      issuedAt: Date.now(),
    });

    const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authUrl.searchParams.set("client_id", config.clientId);
    authUrl.searchParams.set("redirect_uri", config.redirectUri);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("scope", config.scopes.join(" "));
    authUrl.searchParams.set("access_type", "offline");
    authUrl.searchParams.set("prompt", "consent");
    authUrl.searchParams.set("include_granted_scopes", "true");
    authUrl.searchParams.set("state", signedState);

    const response = NextResponse.redirect(authUrl.toString());
    response.cookies.set(OAUTH_STATE_COOKIE, nonce, {
      httpOnly: true,
      sameSite: "lax",
      secure: request.url.startsWith("https://"),
      path: "/",
      maxAge: 15 * 60,
    });
    return response;
  } catch {
    return NextResponse.redirect(
      new URL("/tools/email-monitoring?gmail=connect_failed", request.url)
    );
  }
}
