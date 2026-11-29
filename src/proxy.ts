import NextAuth from "next-auth";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { authConfig } from "@/lib/auth.config";

// Plain auth middleware (no custom handler), so the `authorized` callback's
// redirect to /admin/login still applies.
const adminGuard = NextAuth(authConfig).auth as unknown as (
  req: NextRequest,
  ev: NextFetchEvent,
) => Promise<Response>;

export default function proxy(req: NextRequest, ev: NextFetchEvent) {
  const { pathname } = req.nextUrl;

  if (pathname.startsWith("/admin")) return adminGuard(req, ev);

  // German is the default locale and lives at unprefixed URLs. A spelled-out
  // /de/… would duplicate content, so send it to the canonical URL.
  // Next emits generated OG images under the internal /de path; serve them as-is.
  const isMetaImage = /\/(opengraph|twitter)-image(\/|$)/.test(pathname);
  if (!isMetaImage && (pathname === "/de" || pathname.startsWith("/de/"))) {
    const url = req.nextUrl.clone();
    url.pathname = pathname.slice(3) || "/";
    return NextResponse.redirect(url, 308);
  }
  if (isMetaImage || pathname === "/en" || pathname.startsWith("/en/")) return NextResponse.next();

  const url = req.nextUrl.clone();
  url.pathname = `/de${pathname === "/" ? "" : pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  // Everything except API routes, Next internals, uploads and files with an extension.
  matcher: ["/((?!api|_next|uploads|.*\\.[^/]+$).*)"],
};
