"use client";

import { startTransition, useActionState, useEffect, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CircleCheck, Pencil, Plus, X } from "lucide-react";
import { saveTransaction } from "@/actions/transactions";
import { Button, Field, Select, buttonClass, cn } from "@/components/ui";

export type CategoryOption = { id: string; name: string; type: "INCOME" | "EXPENSE" };
export type WalletOption = { id: string; name: string; isDefault: boolean };
export type TxnInitial = {
  id: string;
  type: "INCOME" | "EXPENSE";
  amount: number;
  categoryId: string;
  walletId: string | null;
  date: string;
  paymentMethod: string | null;
  note: string | null;
};

const PAYMENT_METHODS = ["UPI", "Debit card", "Credit card", "Net banking", "Cash"];

function today() {
  return new Date().toLocaleDateString("en-CA"); // yyyy-mm-dd in the user's own time zone
}

export function TransactionSheet({
  categories,
  wallets,
  initial,
  defaultOpen = false,
  trigger = "button",
}: {
  categories: CategoryOption[];
  wallets: WalletOption[];
  initial?: TxnInitial;
  defaultOpen?: boolean;
  trigger?: "button" | "icon";
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [open, setOpen] = useState(defaultOpen);
  const [state, action, pending] = useActionState(saveTransaction, undefined);

  const defaultWallet = wallets.find((w) => w.isDefault)?.id ?? wallets[0]?.id ?? "";
  const [type, setType] = useState<"INCOME" | "EXPENSE">(initial?.type ?? "EXPENSE");
  const [keep, setKeep] = useState({
    date: initial?.date ?? "",
    walletId: initial?.walletId ?? defaultWallet,
    paymentMethod: initial?.paymentMethod ?? "UPI",
  });
  const [formKey, setFormKey] = useState(0); // changing it clears the form
  const [savedCount, setSavedCount] = useState(0);

  // React to each save result
  useEffect(() => {
    if (!state?.ok) return;
    if (state.intent === "another" && !initial) {
      setSavedCount((c) => c + 1);
      if (state.keep) {
        setKeep({
          date: state.keep.date,
          walletId: state.keep.walletId ?? defaultWallet,
          paymentMethod: state.keep.paymentMethod ?? "UPI",
        });
      }
      setFormKey((k) => k + 1);
    } else {
      close();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  function openSheet() {
    setSavedCount(0);
    setFormKey((k) => k + 1);
    if (!initial) setKeep((k) => ({ ...k, date: today() }));
    setOpen(true);
  }

  function close() {
    setOpen(false);
    setSavedCount(0);
    // Drop ?new=1 from the address so a refresh doesn't reopen the panel
    if (searchParams.get("new")) {
      const params = new URLSearchParams(searchParams.toString());
      params.delete("new");
      router.replace(`/transactions${params.size ? `?${params}` : ""}`, { scroll: false });
    }
  }

  // Fill today's date on first open (can't be done during server render)
  useEffect(() => {
    if (open && !keep.date) setKeep((k) => ({ ...k, date: today() }));
  }, [open, keep.date]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const err = (k: string) => (state && !state.ok ? state.fieldErrors?.[k]?.[0] : undefined);
  const options = categories.filter((c) => c.type === type);
  const isEdit = Boolean(initial);

  let triggerEl: ReactNode;
  if (trigger === "icon") {
    triggerEl = (
      <button
        type="button"
        onClick={openSheet}
        aria-label="Edit transaction"
        className="flex h-8 w-8 items-center justify-center rounded-md text-neutral-600 hover:bg-neutral-100"
      >
        <Pencil size={16} aria-hidden />
      </button>
    );
  } else {
    triggerEl = (
      <button type="button" onClick={openSheet} className={buttonClass("primary")}>
        <Plus size={16} aria-hidden /> Add Transaction
      </button>
    );
  }

  return (
    <>
      {triggerEl}
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/35" onClick={close}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={isEdit ? "Edit transaction" : "Add transaction"}
            className="flex h-full w-full max-w-[440px] flex-col gap-5 overflow-y-auto bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-semibold">{isEdit ? "Edit transaction" : "Add transaction"}</h2>
                <p className="mt-1 text-[13px] text-neutral-500">Record money coming in or going out.</p>
              </div>
              <button
                type="button"
                onClick={close}
                aria-label="Close"
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-neutral-100"
              >
                <X size={18} aria-hidden />
              </button>
            </div>

            {savedCount > 0 && (
              <div role="status" className="flex items-center gap-2.5 rounded-xl border border-green-200 bg-green-50 px-3 py-2.5 text-[13px] text-green-800">
                <CircleCheck size={18} aria-hidden />
                <span>
                  <strong>Saved!</strong> {savedCount === 1 ? "1 transaction" : `${savedCount} transactions`} added. Enter the next one.
                </span>
              </div>
            )}
            {state && !state.ok && state.error && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                {state.error}
              </p>
            )}

            <form
              key={formKey}
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
                startTransition(() => action(fd));
              }}
              className="flex flex-1 flex-col gap-5"
            >
              {initial && <input type="hidden" name="id" value={initial.id} />}
              <input type="hidden" name="type" value={type} />

              <div role="group" aria-label="Transaction type" className="grid grid-cols-2 rounded-xl bg-neutral-100 p-1">
                {(["EXPENSE", "INCOME"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={type === t}
                    onClick={() => setType(t)}
                    className={cn(
                      "h-10 rounded-lg text-sm font-medium",
                      type === t ? "bg-white shadow-sm" : "text-neutral-600",
                      type === t && (t === "EXPENSE" ? "text-expense" : "text-income"),
                    )}
                  >
                    {t === "EXPENSE" ? "Expense" : "Income"}
                  </button>
                ))}
              </div>

              <Field label="Amount" error={err("amount")}>
                <div className="flex h-13 items-center rounded-lg border border-neutral-300 px-3 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
                  <span className="mr-1.5 text-xl text-neutral-500">₹</span>
                  <input
                    name="amount"
                    inputMode="decimal"
                    placeholder="0.00"
                    autoFocus
                    defaultValue={initial ? String(initial.amount) : ""}
                    className="min-w-0 flex-1 bg-transparent text-2xl font-semibold outline-none"
                  />
                </div>
              </Field>

              <div className="grid grid-cols-2 gap-3">
                <Field label="Category" error={err("categoryId")}>
                  <Select
                    key={type}
                    name="categoryId"
                    defaultValue={initial && initial.type === type ? initial.categoryId : ""}
                  >
                    <option value="" disabled>
                      Choose…
                    </option>
                    {options.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Date" error={err("date")}>
                  <input
                    type="date"
                    name="date"
                    defaultValue={keep.date}
                    key={keep.date}
                    className="h-11 w-full rounded-lg border border-neutral-300 px-3 text-sm outline-none focus:border-primary"
                  />
                </Field>
                <Field label="Account" error={err("walletId")}>
                  <Select name="walletId" defaultValue={keep.walletId}>
                    {wallets.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Payment method">
                  <Select name="paymentMethod" defaultValue={keep.paymentMethod}>
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m}>{m}</option>
                    ))}
                  </Select>
                </Field>
              </div>

              <Field label={<>Note <span className="font-normal text-neutral-500">(optional)</span></>} error={err("note")}>
                <textarea
                  name="note"
                  rows={3}
                  maxLength={200}
                  defaultValue={initial?.note ?? ""}
                  placeholder="e.g. Weekly vegetables and milk"
                  className="resize-y rounded-lg border border-neutral-300 p-2.5 text-sm outline-none focus:border-primary"
                />
              </Field>

              {/* Big Save on top, then Cancel and "Save & add another" side by side (fits narrow phones) */}
              <div className="mt-auto grid grid-cols-2 gap-2.5 pt-2">
                <Button type="submit" name="intent" value="save" disabled={pending} className="col-span-2 h-12 text-[15px] font-semibold">
                  {pending ? "Saving…" : isEdit ? "Save changes" : "Save"}
                </Button>
                <Button type="button" variant="outline" onClick={close} className={cn("h-11", isEdit && "col-span-2")}>
                  Cancel
                </Button>
                {!isEdit && (
                  <button
                    type="submit"
                    name="intent"
                    value="another"
                    disabled={pending}
                    className={buttonClass("outline", "h-11 gap-1.5 border-[1.5px] border-primary px-2 font-semibold whitespace-nowrap text-primary")}
                  >
                    <Plus size={16} aria-hidden />
                    <span className="min-[400px]:hidden">Add another</span>
                    <span className="hidden min-[400px]:inline">Save &amp; add another</span>
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
