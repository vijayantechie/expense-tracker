import type { Metadata } from "next";
import Link from "next/link";
import { ResetForm } from "@/components/auth/reset-forms";

export const metadata: Metadata = { title: "Set a new password" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ email?: string; token?: string }> }) {
  const { email, token } = await searchParams;
  if (!email || !token) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-[26px] font-bold tracking-tight">Link not complete</h1>
        <p className="text-sm text-neutral-500">Open the link from your email again, or ask for a new one.</p>
        <Link href="/forgot-password" className="text-sm font-semibold text-primary hover:underline">
          Send a new link
        </Link>
      </div>
    );
  }
  return <ResetForm email={email} token={token} />;
}
