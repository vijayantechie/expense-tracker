import type { Metadata } from "next";
import Link from "next/link";
import { Bell, Database, Shield, SlidersHorizontal, User, type LucideIcon } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";
import { toNumber } from "@/lib/format";
import { signOutAction } from "@/actions/auth";
import { Card, PageHeader, buttonClass, cn } from "@/components/ui";
import {
  DeleteAccountForm,
  ImportForm,
  NotificationsForm,
  PasswordForm,
  PreferencesForm,
  ProfileForm,
} from "@/components/settings/forms";
import { AppLockSettings } from "@/components/app-lock/app-lock-settings";

export const metadata: Metadata = { title: "Settings" };

const TABS: { id: string; label: string; icon: LucideIcon }[] = [
  { id: "profile", label: "Profile", icon: User },
  { id: "preferences", label: "Preferences", icon: SlidersHorizontal },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "security", label: "Security", icon: Shield },
  { id: "data", label: "Data & account", icon: Database },
];

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab: raw } = await searchParams;
  const tab = TABS.some((t) => t.id === raw) ? raw! : "profile";
  const id = await requireUserId();
  const user = await prisma.user.findUniqueOrThrow({ where: { id } });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Settings" subtitle="Make the app work the way you like." />

      <div className="flex flex-wrap items-start gap-6">
        <nav aria-label="Settings sections" className="flex w-full gap-0.5 overflow-x-auto md:w-56 md:flex-col">
          {TABS.map(({ id, label, icon: Icon }) => (
            <Link
              key={id}
              href={`/settings?tab=${id}`}
              aria-current={tab === id ? "page" : undefined}
              className={cn(
                "flex h-10 shrink-0 items-center gap-2.5 rounded-lg px-3 text-sm font-medium",
                tab === id ? "bg-primary/10 text-primary" : "text-neutral-600 hover:bg-neutral-100",
              )}
            >
              <Icon size={16} aria-hidden /> {label}
            </Link>
          ))}
        </nav>

        <div className="flex min-w-0 flex-[999_1_480px] flex-col gap-4">
          {tab === "profile" && (
            <ProfileForm name={user.name ?? ""} email={user.email} monthlyIncome={user.monthlyIncome ? toNumber(user.monthlyIncome) : null} />
          )}
          {tab === "preferences" && <PreferencesForm currency={user.currency} locale={user.locale} weekStartsOn={user.weekStartsOn} />}
          {tab === "notifications" && (
            <NotificationsForm
              notifyBudget={user.notifyBudget}
              notifyBills={user.notifyBills}
              notifyLarge={user.notifyLarge}
              largeExpenseLimit={toNumber(user.largeExpenseLimit)}
            />
          )}
          {tab === "security" && (
            <>
              <AppLockSettings userId={user.id} email={user.email} />
              <PasswordForm hasPassword={Boolean(user.password)} />
              <Card className="flex flex-wrap items-center gap-4 p-6">
                <div className="min-w-[220px] flex-1">
                  <h2 className="text-[17px] font-semibold">Sign out</h2>
                  <p className="mt-1 text-[13px] text-neutral-500">Sign out of this device.</p>
                </div>
                <form action={signOutAction}>
                  <button type="submit" className={buttonClass("outline", "h-11 text-red-600")}>
                    Sign out
                  </button>
                </form>
              </Card>
            </>
          )}
          {tab === "data" && (
            <>
              <Card className="flex flex-wrap items-center gap-4 p-6">
                <div className="min-w-[220px] flex-1">
                  <h2 className="text-[17px] font-semibold">Export everything</h2>
                  <p className="mt-1 text-[13px] text-neutral-500">All your transactions as a CSV file that opens in Excel or Google Sheets.</p>
                </div>
                <a href="/api/export?period=all" className={buttonClass("outline", "h-11")}>
                  Download CSV
                </a>
              </Card>
              <ImportForm />
              <DeleteAccountForm email={user.email} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
