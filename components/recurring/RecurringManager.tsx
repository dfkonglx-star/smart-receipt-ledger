"use client";

import { CATEGORIES, emojiOf, money, api } from "@/lib/shared/utils";
import { useAction } from "@/lib/shared/useAction";

type Rule = { id: string; name: string; amount: number; category: string; dayOfMonth: number };

export default function RecurringManager({ rows }: { rows: Rule[] }) {
  const { busy, run } = useAction();

  // Get all inputs by name, { name: "Netflix", amount: "55" }
  async function add(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); // stop page reload
    const form = event.currentTarget;
    const rule = Object.fromEntries(new FormData(form));
    const added = await run(() => api("/api/recurring", "POST", rule), "Added — it will be recorded automatically when due");
    if (added) form.reset();
  }

  function remove(rule: Rule) {
    if (confirm(`Delete "${rule.name}"?`)) run(() => api("/api/recurring/" + rule.id, "DELETE"), "Deleted");
  }

  return (
    <>
      <form onSubmit={add} className="grid gap-4">
        <label>Name<input name="name" placeholder="e.g. Netflix" maxLength={100} required /></label>
        <label>Amount (RM)<input name="amount" type="number" inputMode="decimal" min="0.01" step="0.01" placeholder="0.00" required /></label>
        <label>Day of month<input name="dayOfMonth" type="number" inputMode="numeric" min="1" max="31" defaultValue="1" required /></label>
        <p className="muted">Shorter months (e.g. February) use their last day instead.</p>
        <label>
          Category
          <select name="category" defaultValue="Other">
            {CATEGORIES.map((category) => <option key={category}>{category}</option>)}
          </select>
        </label>
        <button disabled={busy} className="btn">+ Add</button>
      </form>

      {rows.length === 0 && <p className="muted">No recurring expenses yet</p>}
      {rows.map((rule) => (
        <div key={rule.id} className="row gap-3">
          <div className="min-w-0">
            <p className="truncate">{emojiOf(rule.category)} {rule.name}</p>
            <p className="muted">{money(rule.amount)} · Monthly on day {rule.dayOfMonth}</p>
          </div>
          <button onClick={() => remove(rule)} disabled={busy} className="link">Delete</button>
        </div>
      ))}
    </>
  );
}
