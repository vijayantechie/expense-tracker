"use client";

import Link from "next/link";
import { startTransition, useActionState } from "react";
import { registerAction } from "@/actions/auth";
import { Button, Field, Input, Select } from "@/components/ui";
import { PasswordInput } from "./password-input";

export function RegisterForm() {
  const [state, action, pending] = useActionState(registerAction, undefined);
  const err = (k: string) => state?.fieldErrors?.[k]?.[0];

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-4"
    >
      {state?.error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {state.error}
        </p>
      )}
      <Field label="Full name" error={err("name")}>
        <Input name="name" placeholder="Your name" autoComplete="name" required />
      </Field>
      <Field label="Email" error={err("email")}>
        <Input name="email" type="email" placeholder="you@example.com" autoComplete="email" required />
      </Field>
      <div className="flex flex-col gap-1.5 text-sm font-medium">
        <span>Password</span>
        <PasswordInput name="password" placeholder="At least 8 characters" autoComplete="new-password" showStrength />
        {err("password") && <span className="text-xs font-normal text-red-700">{err("password")}</span>}
      </div>
      <Field label="Confirm password" error={err("confirm")}>
        <Input name="confirm" type="password" placeholder="Type your password again" autoComplete="new-password" required />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Money you have now" error={err("openingBalance")}>
          <div className="flex h-11 items-center rounded-lg border border-neutral-300 px-3 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
            <span className="mr-1.5 text-neutral-500">₹</span>
            <input
              name="openingBalance"
              inputMode="decimal"
              placeholder="1,000"
              className="min-w-0 flex-1 bg-transparent text-sm outline-none"
            />
          </div>
        </Field>
        <Field label="Currency">
          <Select name="currency" defaultValue="INR">
            <option value="INR">₹ INR</option>
            <option value="USD">$ USD</option>
            <option value="EUR">€ EUR</option>
          </Select>
        </Field>
      </div>
      <p className="-mt-2 text-xs text-neutral-500">Your starting balance, so your totals are right from day one.</p>
      <label className="flex items-start gap-2 text-[13px] text-neutral-600">
        <input type="checkbox" name="terms" className="mt-0.5 h-4 w-4 accent-[#650086]" />
        <span>I agree to the Terms and Privacy Policy</span>
      </label>
      {err("terms") && <span className="-mt-2 text-xs text-red-700">{err("terms")}</span>}
      <Button type="submit" disabled={pending} className="h-11 w-full font-semibold">
        {pending ? "Creating account…" : "Create account"}
      </Button>
      <p className="text-center text-sm text-neutral-600">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
