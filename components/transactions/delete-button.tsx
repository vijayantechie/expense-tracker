"use client";

import { Trash2 } from "lucide-react";
import { deleteTransaction } from "@/actions/transactions";

export function DeleteTransactionButton({ id }: { id: string }) {
  return (
    <form
      action={deleteTransaction}
      onSubmit={(e) => {
        if (!confirm("Delete this transaction? This can't be undone.")) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        aria-label="Delete transaction"
        className="flex h-8 w-8 items-center justify-center rounded-md text-red-600 hover:bg-red-50"
      >
        <Trash2 size={16} aria-hidden />
      </button>
    </form>
  );
}
