"use client";

import { api } from "@/lib/shared/utils";
import { useAction } from "@/lib/shared/useAction";

// button to delete a receipt
export default function DeleteReceiptButton({ id }: { id: string }) {
  const { busy, run } = useAction();

  function remove() {
    if (confirm("Delete this receipt?")) run(() => api("/api/receipts/" + id, "DELETE"), "Deleted");
  }

  return (
    <button onClick={remove} disabled={busy} className="text-xs text-slate-400 hover:text-rose-500 disabled:opacity-50">
      {busy ? "Deleting…" : "Delete"}
    </button>
  );
}
