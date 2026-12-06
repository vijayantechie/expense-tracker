"use server";

import bcrypt from "bcryptjs";
import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { signIn, signOut } from "@/auth";
import { prisma } from "@/lib/prisma";
import { createDefaults } from "@/lib/defaults";
import { registerSchema, type FieldErrors } from "@/lib/validations";

export type AuthFormState = { error?: string; fieldErrors?: FieldErrors } | undefined;

export async function loginAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  try {
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirectTo: "/dashboard",
    });
  } catch (error) {
    if (error instanceof AuthError) return { error: "Wrong email or password." };
    throw error; // the redirect after a successful sign-in is thrown as an error too
  }
}

export async function registerAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const parsed = registerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors };

  const { name, email, password, openingBalance, currency } = parsed.data;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return { fieldErrors: { email: ["An account with this email already exists"] } };

  const user = await prisma.user.create({
    data: { name, email, currency, password: await bcrypt.hash(password, 12) },
  });
  await createDefaults(user.id, openingBalance);

  // Account created: send them to the login page with a success message.
  redirect(`/login?registered=1&email=${encodeURIComponent(email)}`);
}

export async function googleSignInAction() {
  await signIn("google", { redirectTo: "/dashboard" });
}

export async function signOutAction() {
  await signOut({ redirectTo: "/login" });
}
