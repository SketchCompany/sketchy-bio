import type { NextAuthConfig } from "next-auth";

// Edge-safe config shared by the middleware and the full auth setup.
// No database or bcrypt here so it can run in the middleware runtime.
export const authConfig = {
  pages: { signIn: "/admin/login" },
  trustHost: true,
  session: { strategy: "jwt" },
  providers: [], // real providers are added in auth.ts (Node runtime)
  callbacks: {
    authorized({ auth, request }) {
      const path = request.nextUrl.pathname;
      const isAdmin = path.startsWith("/admin");
      const isLogin = path === "/admin/login";
      // Guard every /admin route except the login page itself.
      if (!isAdmin || isLogin || auth?.user) return true;
      // Redirect ourselves with a relative callbackUrl: behind the Cloudflare Tunnel
      // Auth.js would otherwise build it from the internal origin (localhost:3008).
      const login = new URL("/admin/login", request.nextUrl);
      login.searchParams.set("callbackUrl", path + request.nextUrl.search);
      return Response.redirect(login);
    },
  },
} satisfies NextAuthConfig;
