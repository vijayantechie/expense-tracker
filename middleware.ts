import NextAuth from "next-auth";
import { authConfig } from "./auth.config";

// Protects every page: logged-out users go to /login, logged-in users skip the auth pages.
export default NextAuth(authConfig).auth;

export const config = {
  // Skip API routes, Next.js files, the app manifest and images (icons must load before sign-in)
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|manifest.webmanifest|icons/|.*\\.(?:png|jpg|svg|ico|webmanifest)$).*)"],
};
