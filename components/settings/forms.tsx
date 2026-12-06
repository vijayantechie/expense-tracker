"use client";

import { startTransition, useActionState, useState, type ReactNode } from "react";
import { CircleCheck } from "lucide-react";
import {
  changePassword,
  deleteAccount,
  importTransactions,
  saveNotificationPrefs,
  savePreferences,
  saveProfile,
  type SettingsState,
} from "@/actions/settings";
import { Switch } from "@/components/modal";
import { Button, Card, Field, Input, Select, cn } from "@/components/ui";

type Action = (prev: SettingsState, fd: FormData) => Promise<SettingsState>;

/** Card + form that shows a green "saved" or red error line after submitting. */
function SettingsForm({
  action,
  title,
  subtitle,
  children,
  submitLabel = "Save changes",
  danger = false,
}: {
  action: Action;
  title: string;
  subtitle: string;
  children: (err: (k: string) => string | undefined) => ReactNode;
  submitLabel?: string;
  danger?: boolean;
}) {
  const [state, run, pending] = useActionState(action, undefined);
  const err = (k: string) => (state && !state.ok ? state.fieldErrors?.[k]?.[0] : undefined);
  return (
    <Card className={cn("p-6", danger && "border-red-200 bg-red-50")}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          startTransition(() => run(fd));
        }}
        className="flex flex-col gap-5"
      >
        <div>
          <h2 className={cn("text-[17px] font-semibold", danger && "text-red-800")}>{title}</h2>
          <p className={cn("mt-1 text-[13px]", danger ? "text-red-900/80" : "text-neutral-500")}>{subtitle}</p>
        </div>
        {children(err)}
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-neutral-100 pt-4">
          {state?.ok && state.message && (
            <span role="status" className="mr-auto flex items-center gap-1.5 text-sm text-green-700">
              <CircleCheck size={16} aria-hidden /> {state.message}
            </span>
          )}
          {state && !state.ok && state.error && (
            <span role="alert" className="mr-auto text-sm text-red-700">
              {state.error}
            </span>
          )}
          <Button type="submit" variant={danger ? "danger" : "primary"} disabled={pending} className="h-11 font-semibold">
            {pending ? "Saving…" : submitLabel}
          </Button>
        </div>
      </form>
    </Card>
  );
}

export function ProfileForm({ name, email, monthlyIncome }: { name: string; email: string; monthlyIncome: number | null }) {
  return (
    <SettingsForm action={saveProfile} title="Profile" subtitle="Your name and how we reach you.">
      {(err) => (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Full name" error={err("name")}>
            <Input name="name" defaultValue={name} autoComplete="name" />
          </Field>
          <Field label="Email" hint="Used to sign in. It can't be changed here.">
            <Input value={email} readOnly disabled className="bg-neutral-50 text-neutral-500" />
          </Field>
          <Field label={<>Monthly income <span className="font-normal text-neutral-500">(optional)</span></>} error={err("monthlyIncome")}>
            <Input name="monthlyIncome" inputMode="decimal" defaultValue={monthlyIncome ?? ""} placeholder="10,000" />
          </Field>
        </div>
      )}
    </SettingsForm>
  );
}

export function PreferencesForm({ currency, locale, weekStartsOn }: { currency: string; locale: string; weekStartsOn: number }) {
  const [week, setWeek] = useState(weekStartsOn);
  return (
    <SettingsForm action={savePreferences} title="Preferences" subtitle="Currency, number format and calendar.">
      {(err) => (
        <>
          <input type="hidden" name="weekStartsOn" value={week} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Currency" error={err("currency")}>
              <Select name="currency" defaultValue={currency}>
                <option value="INR">₹ Indian Rupee (INR)</option>
                <option value="USD">$ US Dollar (USD)</option>
                <option value="EUR">€ Euro (EUR)</option>
                <option value="GBP">£ British Pound (GBP)</option>
              </Select>
            </Field>
            <Field label="Number format" error={err("locale")}>
              <Select name="locale" defaultValue={locale}>
                <option value="en-IN">1,32,000 (Indian)</option>
                <option value="en-US">132,000 (International)</option>
              </Select>
            </Field>
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium">Week starts on</span>
            <div role="radiogroup" aria-label="Week starts on" className="flex gap-2">
              {[
                [1, "Monday"],
                [0, "Sunday"],
              ].map(([v, label]) => (
                <button
                  key={label}
                  type="button"
                  role="radio"
                  aria-checked={week === v}
                  onClick={() => setWeek(v as number)}
                  className={cn(
                    "h-10 rounded-lg border-[1.5px] px-5 text-sm font-medium",
                    week === v ? "border-primary bg-primary/10 text-primary" : "border-neutral-200 text-neutral-600",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </SettingsForm>
  );
}

export function NotificationsForm(props: { notifyBudget: boolean; notifyBills: boolean; notifyLarge: boolean; largeExpenseLimit: number }) {
  const [budget, setBudget] = useState(props.notifyBudget);
  const [bills, setBills] = useState(props.notifyBills);
  const [large, setLarge] = useState(props.notifyLarge);
  const row = (title: string, note: string, control: ReactNode) => (
    <div className="flex items-center gap-4 border-t border-neutral-100 py-3.5 first:border-t-0">
      <div className="min-w-0 flex-1">
        <div className="font-medium">{title}</div>
        <div className="mt-0.5 text-[13px] text-neutral-500">{note}</div>
      </div>
      {control}
    </div>
  );
  return (
    <SettingsForm action={saveNotificationPrefs} title="Notifications" subtitle="Shown under the bell at the top of the app.">
      {(err) => (
        <div className="flex flex-col">
          {row("Budget alerts", "When a category reaches its alert level (80%, 90% or 100%)", <Switch name="notifyBudget" checked={budget} onChange={setBudget} label="Budget alerts" />)}
          {row("Bill reminders", "On the day a \"Remind me\" recurring payment is due", <Switch name="notifyBills" checked={bills} onChange={setBills} label="Bill reminders" />)}
          {row("Large expense alert", "When a single expense is at or above the amount below", <Switch name="notifyLarge" checked={large} onChange={setLarge} label="Large expense alert" />)}
          <div className="max-w-[240px] pt-1">
            <Field label="Large expense amount" error={err("largeExpenseLimit")}>
              <Input name="largeExpenseLimit" inputMode="decimal" defaultValue={props.largeExpenseLimit} />
            </Field>
          </div>
        </div>
      )}
    </SettingsForm>
  );
}

export function PasswordForm({ hasPassword }: { hasPassword: boolean }) {
  return (
    <SettingsForm
      action={changePassword}
      title={hasPassword ? "Change password" : "Set a password"}
      subtitle={hasPassword ? "Use at least 8 characters, with a number." : "You sign in with Google. Add a password to sign in with email too."}
      submitLabel={hasPassword ? "Update password" : "Set password"}
    >
      {(err) => (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {hasPassword && (
            <Field label="Current password" error={err("current")}>
              <Input name="current" type="password" autoComplete="current-password" />
            </Field>
          )}
          <Field label="New password" error={err("password")}>
            <Input name="password" type="password" autoComplete="new-password" />
          </Field>
          <Field label="Confirm new password" error={err("confirm")}>
            <Input name="confirm" type="password" autoComplete="new-password" />
          </Field>
        </div>
      )}
    </SettingsForm>
  );
}

export function ImportForm() {
  return (
    <SettingsForm
      action={importTransactions}
      title="Import transactions"
      subtitle="Upload a CSV from your bank or another app. Needs Date (YYYY-MM-DD), Category and Amount columns; Type, Account, Payment method and Note are optional."
      submitLabel="Import"
    >
      {() => (
        <input
          type="file"
          name="file"
          accept=".csv,text/csv"
          className="block w-full text-sm file:mr-3 file:h-10 file:rounded-lg file:border-0 file:bg-neutral-100 file:px-4 file:font-medium hover:file:bg-neutral-200"
        />
      )}
    </SettingsForm>
  );
}

export function DeleteAccountForm({ email }: { email: string }) {
  return (
    <SettingsForm
      action={deleteAccount}
      danger
      title="Delete account"
      subtitle="Removes your account and all your data for good. This can't be undone."
      submitLabel="Delete my account"
    >
      {(err) => (
        <Field label={<>Type <strong>{email}</strong> to confirm</>} error={err("confirm")}>
          <Input name="confirm" autoComplete="off" className="bg-white" />
        </Field>
      )}
    </SettingsForm>
  );
}
