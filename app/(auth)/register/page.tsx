import type { Metadata } from "next";
import { googleEnabled } from "@/auth";
import { GoogleButton } from "@/components/auth/google-button";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata: Metadata = { title: "Create account" };

export default function RegisterPage() {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-[26px] font-bold tracking-tight">Create your account</h1>
        <p className="mt-1 text-sm text-neutral-500">Free, and it takes under a minute.</p>
      </div>
      {googleEnabled && <GoogleButton label="Sign up with Google" />}
      <RegisterForm />
    </div>
  );
}
