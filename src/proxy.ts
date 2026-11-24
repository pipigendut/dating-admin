import { NextResponse, type NextRequest } from "next/server";

// Mirrors REFRESH_COOKIE in lib/server/session (that module is server-only and
// not meant for the proxy).
const REFRESH_COOKIE = "swipee_admin_rt";

/**
 * Optimistic routing only: without a session cookie, pages redirect to the
 * sign-in page, and a signed-in admin skips it. Real authorisation happens on
 * the backend for every API call.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hasSession = request.cookies.has(REFRESH_COOKIE);
  const onLogin = pathname === "/login";

  if (!hasSession && !onLogin) {
    const url = new URL("/login", request.url);
    if (pathname !== "/") url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  if (hasSession && onLogin) {
    return NextResponse.redirect(new URL("/", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // Pages only: not route handlers, Next.js internals or static files.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)"],
};
