import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const APP_PREFIXES = ["/dashboard", "/invoices", "/clients", "/items", "/settings", "/onboarding"];
// The invoice builder works for guests: they only sign in when they send.
const GUEST_ALLOWED = ["/invoices/new"];
const OLD_HOST = "billam-six.vercel.app";

/**
 * Refreshes the Supabase session cookie on every request and keeps
 * signed-out visitors out of the app. Authorization itself is enforced by RLS.
 */
export async function proxy(request: NextRequest) {
  // Billam moved from billam-six.vercel.app to its own domain. Send old links
  // (invoices shared on WhatsApp, bookmarks) to the same page on the new address.
  // API routes stay put so payment callbacks never hit a redirect.
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (appUrl && request.nextUrl.hostname === OLD_HOST && !request.nextUrl.pathname.startsWith("/api/")) {
    const target = new URL(request.nextUrl.pathname + request.nextUrl.search, appUrl);
    if (target.hostname !== OLD_HOST) return NextResponse.redirect(target, 308);
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return NextResponse.next();

  // If Supabase's redirect allow-list doesn't include /auth/callback, sign-in links
  // land on the Site URL with ?code=…. Finish the sign-in instead of dropping it.
  const authCode = request.nextUrl.searchParams.get("code");
  if (authCode && request.nextUrl.pathname === "/") {
    const callback = request.nextUrl.clone();
    callback.pathname = "/auth/callback";
    callback.search = `?code=${encodeURIComponent(authCode)}&next=/dashboard`;
    return NextResponse.redirect(callback);
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, anon, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet) => {
        toSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isApp = APP_PREFIXES.some((p) => path === p || path.startsWith(p + "/"));
  if (!user && isApp && !GUEST_ALLOWED.includes(path)) {
    const login = request.nextUrl.clone();
    login.pathname = "/login";
    login.search = `?next=${encodeURIComponent(path + request.nextUrl.search)}`;
    return NextResponse.redirect(login);
  }

  if (user && path === "/login") {
    const dash = request.nextUrl.clone();
    dash.pathname = "/dashboard";
    dash.search = "";
    return NextResponse.redirect(dash);
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/webhooks|api/cron|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
