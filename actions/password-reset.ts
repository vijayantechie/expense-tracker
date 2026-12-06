"use server";

import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email";
import { forgotSchema, resetPasswordSchema, type FieldErrors } from "@/lib/validations";

export type ResetState = { ok?: boolean; error?: string; fieldErrors?: FieldErrors } | undefined;

const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const identifier = (email: string) => `reset:${email}`;

async function appOrigin() {
  if (process.env.AUTH_URL) return process.env.AUTH_URL.replace(/\/api\/auth\/?$/, "").replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function requestPasswordReset(_prev: ResetState, formData: FormData): Promise<ResetState> {
  const parsed = forgotSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors };
  const { email } = parsed.data;

  const user = await prisma.user.findUnique({ where: { email } });
  // Same answer whether or not the account exists, so nobody can test which emails are registered.
  if (user) {
    const token = randomBytes(32).toString("hex");
    await prisma.verificationToken.deleteMany({ where: { identifier: identifier(email) } });
    await prisma.verificationToken.create({
      data: { identifier: identifier(email), token: hash(token), expires: new Date(Date.now() + 30 * 60 * 1000) },
    });
    const link = `${await appOrigin()}/reset-password?email=${encodeURIComponent(email)}&token=${token}`;
    await sendEmail({
      to: email,
      subject: "Reset your Expense Tracker password",
      text: `Someone asked to reset the password for your Expense Tracker account.\n\nSet a new password here (the link works for 30 minutes):\n${link}\n\nIf it wasn't you, ignore this email. Your password stays the same.`,
      html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#0a0a0a">
        <h2 style="margin:0 0 12px">Reset your password</h2>
        <p>Someone asked to reset the password for your Expense Tracker account.</p>
        <p><a href="${link}" style="display:inline-block;background:#650086;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">Set a new password</a></p>
        <p style="color:#737373;font-size:13px">The link works for 30 minutes. If it wasn't you, ignore this email. Your password stays the same.</p>
      </div>`,
    });
  }
  return { ok: true };
}

export async function resetPassword(_prev: ResetState, formData: FormData): Promise<ResetState> {
  const parsed = resetPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors };
  const { email, token, password } = parsed.data;

  const record = await prisma.verificationToken.findUnique({ where: { token: hash(token) } });
  if (!record || record.identifier !== identifier(email) || record.expires < new Date()) {
    return { error: "This link has expired or was already used. Ask for a new one." };
  }

  await prisma.user.update({ where: { email }, data: { password: await bcrypt.hash(password, 12) } });
  await prisma.verificationToken.deleteMany({ where: { identifier: identifier(email) } });
  redirect("/login?reset=1");
}
