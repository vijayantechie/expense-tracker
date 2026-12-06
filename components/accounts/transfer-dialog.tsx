"use client";

import { startTransition, useActionState, useEffect, useState } from "react";
import { ArrowDownUp, ArrowLeftRight } from "lucide-react";
import { saveTransfer } from "@/actions/wallets";
import { Modal } from "@/components/modal";
import { Button, Field, Input, buttonClass, cn } from "@/components/ui";

export type TransferWallet = { id: string; name: string; balance: number; balanceText: string };

export function TransferDialog({
  wallets,
  defaultTo,
  label = "Transfer money",
  variant = "outline",
  currencySymbol = "₹",
}: {
  wallets: TransferWallet[];
  defaultTo?: string;
  label?: string;
  variant?: "outline" | "primary";
  currencySymbol?: string;
}) {
  const first = wallets[0]?.id ?? "";
  const second = wallets.find((w) => w.id !== first)?.id ?? "";
  const [open, setOpen] = useState(false);
  const [fromId, setFromId] = useState(first);
  const [toId, setToId] = useState(defaultTo ?? second);
  const [amount, setAmount] = useState("");
  const [state, action, pending] = useActionState(saveTransfer, undefined);

  useEffect(() => {
    if (state?.ok) setOpen(false);
  }, [state]);

  function show() {
    const to = defaultTo ?? second;
    setToId(to);
    setFromId(first === to ? second : first);
    setAmount("");
    setOpen(true);
  }

  const err = (k: string) => (state && !state.ok ? state.fieldErrors?.[k]?.[0] : undefined);
  const num = Number(amount.replace(/[,\s]/g, "")) || 0;
  const from = wallets.find((w) => w.id === fromId);
  const to = wallets.find((w) => w.id === toId);
  const fmt = (v: number) => `${v < 0 ? "−" : ""}${currencySymbol}${Math.abs(v).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

  const picker = (value: string, set: (v: string) => void, other: string, labelText: string) => (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium">{labelText}</span>
      <div role="radiogroup" aria-label={`${labelText} account`} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {wallets.map((w) => {
          const on = value === w.id;
          const disabled = other === w.id;
          return (
            <button
              key={w.id}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={disabled}
              onClick={() => set(w.id)}
              className={cn(
                "flex flex-col items-center gap-0.5 rounded-xl border-[1.5px] px-1.5 py-2.5",
                on ? "border-primary bg-primary/10 text-primary" : "border-neutral-200",
                disabled && "opacity-40",
              )}
            >
              <span className="w-full truncate text-center text-[13px] font-semibold">{w.name}</span>
              <span className="text-[11px] text-neutral-500">{w.balanceText}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  if (wallets.length < 2) return null;

  return (
    <>
      <button
        type="button"
        onClick={show}
        className={buttonClass(variant, variant === "outline" ? "border-[1.5px] border-primary font-semibold text-primary" : "font-semibold")}
      >
        <ArrowLeftRight size={16} aria-hidden /> {label}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Transfer money" subtitle="Move money between your own accounts." width={520}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            startTransition(() => action(fd));
          }}
          className="flex flex-col gap-4"
        >
          <input type="hidden" name="fromId" value={fromId} />
          <input type="hidden" name="toId" value={toId} />
          {state && !state.ok && state.error && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {state.error}
            </p>
          )}
          {picker(fromId, setFromId, toId, "From")}
          <div className="-my-1.5 flex justify-center">
            <button
              type="button"
              onClick={() => {
                setFromId(toId);
                setToId(fromId);
              }}
              aria-label="Swap from and to"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-neutral-200 bg-white"
            >
              <ArrowDownUp size={16} aria-hidden />
            </button>
          </div>
          {picker(toId, setToId, fromId, "To")}
          {err("toId") && <span className="-mt-2 text-xs text-red-700">{err("toId")}</span>}

          <div className="grid grid-cols-2 gap-3">
            <Field label="Amount" error={err("amount")}>
              <Input name="amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="1,000" />
            </Field>
            <Field label="Date" error={err("date")}>
              <Input name="date" type="date" defaultValue={new Date().toLocaleDateString("en-CA")} />
            </Field>
          </div>
          <Field label={<>Note <span className="font-normal text-neutral-500">(optional)</span></>}>
            <Input name="note" placeholder="e.g. ATM withdrawal" maxLength={120} />
          </Field>

          {from && to && num > 0 && (
            <div className="flex flex-col gap-1.5 rounded-xl bg-neutral-50 p-3 text-[13px]">
              <span className="text-neutral-500">After this transfer</span>
              <div className="flex justify-between">
                <span>{from.name}</span>
                <span>
                  <span className="text-neutral-500">{fmt(from.balance)} →</span> <strong>{fmt(from.balance - num)}</strong>
                </span>
              </div>
              <div className="flex justify-between">
                <span>{to.name}</span>
                <span>
                  <span className="text-neutral-500">{fmt(to.balance)} →</span> <strong>{fmt(to.balance + num)}</strong>
                </span>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2.5">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} className="h-11">
              Cancel
            </Button>
            <Button type="submit" disabled={pending} className="h-11 font-semibold">
              {pending ? "Moving…" : "Transfer"}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
