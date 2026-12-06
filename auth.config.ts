import type { NextAuthConfig } from "next-auth";

// Edge-safe part of the auth config (no database). Used by middleware.ts.
const AUTH_PAGES = ["/login", "/register", "/forgot-password", "/reset-password"];

// AUTH_SECRET signs login sessions. On your own computer the app falls back to a fixed
// development-only value so sign-in works out of the box; in production (Vercel) a real
// AUTH_SECRET is required and the app refuses to sign anyone in without it.
const secret =
  process.env.AUTH_SECRET ||
  (process.env.NODE_ENV !== "production" ? "dev-only-secret-change-me-0f3c9a7e5b1d4f2a8c6e" : undefined);

if (!process.env.AUTH_SECRET && process.env.NODE_ENV !== "production") {
  console.warn("[auth] AUTH_SECRET is not set. Using a development-only secret. Add AUTH_SECRET to .env before deploying.");
}

export const authConfig = {
  secret,
  pages: { signIn: "/login" },
  session: { strategy: "jwt" },
  providers: [],
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const loggedIn = !!auth?.user;
      const onAuthPage = AUTH_PAGES.some((p) => nextUrl.pathname.startsWith(p));
      if (onAuthPage) {
        return loggedIn ? Response.redirect(new URL("/dashboard", nextUrl)) : true;
      }
      return loggedIn; // false → redirect to /login
    },
    jwt({ token, user }) {
      if (user?.id) token.id = user.id;
      return token;
    },
    session({ session, token }) {
      if (token.id && session.user) session.user.id = token.id as string;
      return session;
    },
  },
} satisfies NextAuthConfig;
