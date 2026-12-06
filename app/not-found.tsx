import Link from "next/link";
import { buttonClass } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#f6f5fa] px-4 text-center">
      <p className="text-sm font-semibold text-primary">404</p>
      <h1 className="text-2xl font-bold tracking-tight">This page doesn&apos;t exist</h1>
      <p className="text-sm text-neutral-500">The link may be old, or the address has a typo.</p>
      <Link href="/dashboard" className={buttonClass("primary", "mt-3")}>
        Go to dashboard
      </Link>
    </main>
  );
}
