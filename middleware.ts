import NextAuth from "next-auth";
import { authConfig } from "./auth.config";

// Protects every page: logged-out users go to /login, logged-in users skip the auth pages.
export default NextAuth(authConfig).auth;

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|svg|ico)$).*)"],
};
