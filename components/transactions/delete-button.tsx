"use client";

import { useTransition } from "react";
import { LoaderCircle, Trash2 } from "lucide-react";
import { deleteTransaction } from "@/actions/transactions";
import { toast } from "@/components/toast";

export function DeleteTransactionButton({ id }: { id: string }) {
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      aria-label="Delete transaction"
      onClick={() => {
        if (!confirm("Delete this transaction? This can't be undone.")) return;
        const fd = new FormData();
        fd.set("id", id);
        startTransition(async () => {
          try {
            await deleteTransaction(fd);
            toast("Transaction deleted");
          } catch {
            toast("Couldn't delete the transaction. Try again.", "error");
          }
        });
      }}
      className="flex h-8 w-8 items-center justify-center rounded-md text-red-600 hover:bg-red-50 disabled:opacity-50"
    >
      {pending ? <LoaderCircle size={16} className="animate-spin" aria-hidden /> : <Trash2 size={16} aria-hidden />}
    </button>
  );
}
