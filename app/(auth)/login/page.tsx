import type { Metadata } from "next";
import { googleEnabled } from "@/auth";
import { GoogleButton } from "@/components/auth/google-button";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reset?: string; registered?: string; email?: string }>;
}) {
  const { reset, registered, email } = await searchParams;
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-[26px] font-bold tracking-tight">Welcome back</h1>
        <p className="mt-1 text-sm text-neutral-500">Sign in to see your money.</p>
      </div>
      {registered === "1" && (
        <p role="status" className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">
          Account created successfully. Sign in to continue.
        </p>
      )}
      {reset === "1" && (
        <p role="status" className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">
          Password updated. Sign in with your new password.
        </p>
      )}
      {googleEnabled && <GoogleButton label="Continue with Google" />}
      <LoginForm email={email} />
    </div>
  );
}
