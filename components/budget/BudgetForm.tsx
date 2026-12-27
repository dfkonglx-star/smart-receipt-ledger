"use client";

import { CATEGORIES, categoryLabel, api } from "@/lib/shared/utils";
import { useAction } from "@/lib/shared/useAction";

export default function BudgetForm({ initial }: { initial: Record<string, number> }) {
  const { busy, run } = useAction();

  // Get all inputs by name, { ALL: "1500", Food: "" }
  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); // stop page reload
    const budgets = Object.fromEntries(new FormData(event.currentTarget));
    run(() => api("/api/budgets", "PUT", { budgets }), "Budget saved");
  }

  return (
    <form onSubmit={save} className="grid gap-2">
      <h2>Set budgets</h2>
      <p className="muted">Set a limit (RM) for this month; leave empty for none. Turns orange at 80%, red when over.</p>
      {["ALL", ...CATEGORIES].map((category) => (
        <label key={category} className="row">
          {categoryLabel(category)}
          <input name={category} defaultValue={initial[category]} type="number" inputMode="decimal" min="0" step="any" placeholder="RM" className="w-32 text-right" />
        </label>
      ))}
      <button disabled={busy} className="btn">{busy ? "Saving…" : "Save"}</button>
    </form>
  );
}
