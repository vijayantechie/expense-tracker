"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { ClipboardPaste } from "lucide-react";
import { importPastedSms } from "@/actions/sms";
import { Button, Card, cn } from "@/components/ui";

export function PasteBox() {
  const [state, action, pending] = useActionState(importPastedSms, undefined);
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (state?.ok && ref.current) ref.current.value = "";
  }, [state]);

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-neutral-100 text-neutral-700">
          <ClipboardPaste size={17} aria-hidden />
        </span>
        <div>
          <h2 className="font-semibold">Paste messages</h2>
          <p className="text-[13px] text-neutral-500">Copy bank SMS from your phone and paste them here. Leave an empty line between messages.</p>
        </div>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          startTransition(() => action(fd));
        }}
        className="flex flex-col gap-2.5"
      >
        <textarea
          ref={ref}
          name="text"
          rows={5}
          placeholder={"Rs.450.00 debited from A/c XX1234 on 05-12-26 to VPA swiggy@axisbank…\n\nSent Rs.3,500.00 From HDFC Bank A/C *1234 To RAMESH…"}
          className="resize-y rounded-lg border border-neutral-300 p-2.5 text-[13px] outline-none focus:border-primary"
        />
        {state && (
          <p role="status" className={cn("text-[13px]", state.ok ? "text-green-700" : "text-neutral-600")}>
            {state.message}
          </p>
        )}
        <Button type="submit" disabled={pending} className="h-10 self-start">
          {pending ? "Reading…" : "Read messages"}
        </Button>
      </form>
    </Card>
  );
}
