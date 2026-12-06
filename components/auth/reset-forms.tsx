"use client";

import Link from "next/link";
import { startTransition, useActionState } from "react";
import { MailCheck } from "lucide-react";
import { requestPasswordReset, resetPassword } from "@/actions/password-reset";
import { Button, Field, Input } from "@/components/ui";
import { PasswordInput } from "./password-input";

function Alert({ text }: { text?: string }) {
  if (!text) return null;
  return (
    <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
      {text}
    </p>
  );
}

export function ForgotForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, undefined);

  if (state?.ok) {
    return (
      <div className="flex flex-col gap-4">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-green-700">
          <MailCheck size={26} aria-hidden />
        </span>
        <div>
          <h1 className="text-[26px] font-bold tracking-tight">Check your email</h1>
          <p className="mt-1 text-sm leading-relaxed text-neutral-500">
            If an account exists for that email, a reset link is on its way. It works for 30 minutes.
          </p>
        </div>
        <Link href="/login" className="text-sm font-semibold text-primary hover:underline">
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-5"
    >
      <div>
        <h1 className="text-[26px] font-bold tracking-tight">Reset your password</h1>
        <p className="mt-1 text-sm text-neutral-500">Enter your email and we&apos;ll send you a link to set a new one.</p>
      </div>
      <Alert text={state?.error} />
      <Field label="Email" error={state?.fieldErrors?.email?.[0]}>
        <Input name="email" type="email" placeholder="you@example.com" autoComplete="email" required />
      </Field>
      <Button type="submit" disabled={pending} className="h-11 font-semibold">
        {pending ? "Sending…" : "Send reset link"}
      </Button>
      <Link href="/login" className="text-center text-sm font-medium text-neutral-600 hover:text-neutral-900">
        Back to sign in
      </Link>
    </form>
  );
}

export function ResetForm({ email, token }: { email: string; token: string }) {
  const [state, action, pending] = useActionState(resetPassword, undefined);
  const err = (k: string) => state?.fieldErrors?.[k]?.[0];

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-5"
    >
      <div>
        <h1 className="text-[26px] font-bold tracking-tight">Set a new password</h1>
        <p className="mt-1 text-sm text-neutral-500">For {email}</p>
      </div>
      <Alert text={state?.error ?? err("token") ?? err("email")} />
      <input type="hidden" name="email" value={email} />
      <input type="hidden" name="token" value={token} />
      <div className="flex flex-col gap-1.5 text-sm font-medium">
        <span>New password</span>
        <PasswordInput name="password" autoComplete="new-password" placeholder="At least 8 characters" showStrength />
        {err("password") && <span className="text-xs font-normal text-red-700">{err("password")}</span>}
      </div>
      <Field label="Confirm new password" error={err("confirm")}>
        <Input name="confirm" type="password" autoComplete="new-password" required />
      </Field>
      <Button type="submit" disabled={pending} className="h-11 font-semibold">
        {pending ? "Saving…" : "Save new password"}
      </Button>
    </form>
  );
}
