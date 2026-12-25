import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const AUTH_ONLY_PATHS = ["/login", "/signup"];
const PUBLIC_PATHS = ["/login", "/signup", "/privacy"];

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // API routes handle strict supabase.auth.getUser() verification themselves;
  // Service Worker, TWA assetlinks verification, and prefetches must never stall on Auth calls.
  if (
    pathname.startsWith("/api/") ||
    pathname.startsWith("/.well-known/") ||
    pathname === "/sw.js" ||
    pathname === "/manifest.webmanifest" ||
    pathname === "/offline.html" ||
    pathname === "/logo.png" ||
    pathname === "/icon-192.png" ||
    pathname === "/icon-512.png" ||
    pathname === "/badge-72.png" ||
    pathname === "/favicon.ico" ||
    request.headers.get("next-router-prefetch") === "1" ||
    request.headers.get("purpose") === "prefetch"
  ) {
    return NextResponse.next();
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return NextResponse.next();
  }

  const isPublic = PUBLIC_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  );
  const isAuthOnly = AUTH_ONLY_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  );

  // Fast-path: if no Supabase auth cookie is present at all, skip remote Auth HTTP calls (<1ms)
  const hasAuthCookie = request.cookies
    .getAll()
    .some((c) => c.name.startsWith("sb-") && c.name.includes("-auth-token"));

  if (!hasAuthCookie) {
    if (!isPublic) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.search = "";
      loginUrl.searchParams.set("next", `${pathname}${request.nextUrl.search}`);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  let response = NextResponse.next({
    request,
  });

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        response = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
        Object.entries(headers).forEach(([key, value]) =>
          response.headers.set(key, value)
        );
      },
    },
  });

  // Read cookie session locally in <2ms without blocking every navigation with a 1.6s+ remote HTTP call.
  // Data API routes still enforce authoritative supabase.auth.getUser() verification server-side.
  const {
    data: { session },
  } = await supabase.auth.getSession();

  let hasValidUser = Boolean(session?.user);

  // Only perform a remote getUser() refresh check if no valid local session or access token expires within 2 minutes
  const nowSec = Math.floor(Date.now() / 1000);
  const expiresAt = session?.expires_at ?? 0;
  const needsRemoteRefresh =
    !session || (expiresAt > 0 && expiresAt - nowSec < 120);

  if (needsRemoteRefresh) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    hasValidUser = Boolean(user);
  }

  if (!hasValidUser && !isPublic) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    loginUrl.searchParams.set("next", `${pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(loginUrl);
  }

  if (hasValidUser && isAuthOnly) {
    const homeUrl = request.nextUrl.clone();
    homeUrl.pathname = "/";
    homeUrl.searchParams.delete("next");
    return NextResponse.redirect(homeUrl);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|\\.well-known/|favicon.ico|sw.js|offline.html|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|js|webmanifest)$).*)",
  ],
};
