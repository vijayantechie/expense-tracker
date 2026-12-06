"use client";

import Link from "next/link";
import { startTransition, useActionState } from "react";
import { loginAction } from "@/actions/auth";
import { Button, Field, Input } from "@/components/ui";
import { PasswordInput } from "./password-input";

export function LoginForm({ email }: { email?: string }) {
  const [state, action, pending] = useActionState(loginAction, undefined);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-5"
    >
      {state?.error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {state.error}
        </p>
      )}
      <Field label="Email">
        <Input name="email" type="email" placeholder="you@example.com" autoComplete="email" defaultValue={email} required />
      </Field>
      <div className="flex flex-col gap-1.5 text-sm font-medium">
        <div className="flex justify-between">
          <span>Password</span>
          <Link href="/forgot-password" className="text-[13px] text-primary hover:underline">
            Forgot password?
          </Link>
        </div>
        <PasswordInput name="password" placeholder="Your password" autoComplete="current-password" />
      </div>
      <Button type="submit" disabled={pending} className="h-11 w-full font-semibold">
        {pending ? "Signing in…" : "Sign in"}
      </Button>
      <p className="text-center text-sm text-neutral-600">
        New here?{" "}
        <Link href="/register" className="font-semibold text-primary hover:underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}
