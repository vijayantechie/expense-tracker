"use client";

import { useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { LoaderCircle, Trash2 } from "lucide-react";
import { deleteTransaction } from "@/actions/transactions";
import { toast } from "@/components/toast";
import { Modal } from "@/components/modal";

export function DeleteTransactionButton({ id }: { id: string }) {
  const [pending, startTransition] = useTransition();
  const [asking, setAsking] = useState(false);

  const remove = () => {
    setAsking(false);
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
  };

  return (
    <>
      <button
        type="button"
        disabled={pending}
        aria-label="Delete transaction"
        onClick={() => setAsking(true)}
        className="flex h-8 w-8 items-center justify-center rounded-md text-red-600 hover:bg-red-50 disabled:opacity-50"
      >
        {pending ? <LoaderCircle size={16} className="animate-spin" aria-hidden /> : <Trash2 size={16} aria-hidden />}
      </button>

      {asking &&
        createPortal(
          <Modal
            open
            onClose={() => setAsking(false)}
            title="Delete transaction?"
            subtitle="This can't be undone."
            width={380}
          >
            <div className="flex justify-end gap-2">
              <button
                type="button"
                autoFocus
                onClick={() => setAsking(false)}
                className="h-9 rounded-lg border border-neutral-200 px-4 text-sm font-medium hover:bg-neutral-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={remove}
                className="h-9 rounded-lg bg-red-600 px-4 text-sm font-medium text-white hover:bg-red-700"
              >
                Delete
              </button>
            </div>
          </Modal>,
          document.body,
        )}
    </>
  );
}
