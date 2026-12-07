"use client";

import { useActionState, useState } from "react";
import { Check, Copy, KeyRound, Smartphone } from "lucide-react";
import { createSmsKey, removeSmsKey } from "@/actions/sms";
import { Button, Card } from "@/components/ui";

function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-medium text-neutral-600">{label}</span>
      <div className="flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-neutral-50 py-1 pr-1 pl-2.5">
        <code className="min-w-0 flex-1 truncate text-[12px]">{value}</code>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard.writeText(value).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            });
          }}
          aria-label={`Copy ${label}`}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md hover:bg-neutral-200"
        >
          {copied ? <Check size={15} className="text-green-700" aria-hidden /> : <Copy size={15} aria-hidden />}
        </button>
      </div>
    </div>
  );
}

export function SetupCard({ hasKey, endpoint }: { hasKey: boolean; endpoint: string }) {
  const [state, create, pending] = useActionState(createSmsKey, undefined);
  const key = state?.key;
  const link = key ? `${endpoint}?key=${key}` : null;

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-primary/10 text-primary">
          <Smartphone size={17} aria-hidden />
        </span>
        <div className="flex-1">
          <h2 className="font-semibold">Auto-import from your phone</h2>
          <p className="text-[13px] text-neutral-500">Android: the free MacroDroid app forwards bank SMS here as they arrive.</p>
        </div>
        {hasKey && !key && <span className="rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-semibold text-green-700">Connected</span>}
      </div>

      {link ? (
        <div className="flex flex-col gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3">
          <p className="text-[13px] font-medium text-amber-900">Copy this link now. It&apos;s shown only once and works like a password.</p>
          <CopyField label="Your private link" value={link} />
        </div>
      ) : (
        <form action={create}>
          <Button type="submit" variant={hasKey ? "outline" : "primary"} disabled={pending} className="h-10">
            <KeyRound size={15} aria-hidden /> {pending ? "Creating…" : hasKey ? "Create a new link" : "Create my private link"}
          </Button>
          {hasKey && <p className="mt-1.5 text-xs text-neutral-500">A new link stops the old one working. Update it in MacroDroid too.</p>}
        </form>
      )}

      <details className="rounded-xl bg-neutral-50 p-3 text-[13px]" open={Boolean(link)}>
        <summary className="cursor-pointer font-medium">Set up MacroDroid (5 minutes)</summary>
        <ol className="mt-2.5 list-decimal space-y-1.5 pl-5 text-neutral-700">
          <li>Install <strong>MacroDroid</strong> from the Play Store (free).</li>
          <li>
            <strong>Add Macro → Trigger → Phone/SMS → SMS Received.</strong> Choose <em>Any number</em>, and set <em>Message content</em> to
            contain <code>debited</code>. Add more SMS triggers for <code>credited</code>, <code>spent</code> and <code>sent</code>, so only bank
            messages are forwarded.
          </li>
          <li>
            <strong>Action → Connectivity → HTTP Request.</strong> Method <code>POST</code>, URL = your private link, content type{" "}
            <code>text/plain</code>, and for the body pick the magic text <strong>SMS message</strong> (shows as <code>[sms_message]</code>).
          </li>
          <li>Save the macro, and allow MacroDroid to read SMS and run in the background (Battery → Unrestricted).</li>
          <li>Test it: use the macro&apos;s &quot;Test actions&quot;, or wait for your next bank SMS. It appears below under <em>To review</em>.</li>
        </ol>
        <p className="mt-2.5 text-xs text-neutral-500">
          Messages that aren&apos;t bank transactions (OTPs, chats, offers) are read and thrown away. They&apos;re never saved.
        </p>
      </details>

      {hasKey && !link && (
        <form action={removeSmsKey}>
          <button type="submit" className="text-xs font-medium text-red-600 hover:underline">
            Turn off auto-import (disable the link)
          </button>
        </form>
      )}
    </Card>
  );
}
