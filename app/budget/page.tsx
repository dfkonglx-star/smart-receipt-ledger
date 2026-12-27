import { requireUser } from "@/lib/shared/server";
import { getBudgets } from "@/lib/shared/spendingQueries";
import { ensureRecurring } from "@/lib/recurring/recordDueExpenses";
import { categoryLabel, money, budgetLeft } from "@/lib/shared/utils";
import BudgetForm from "@/components/budget/BudgetForm";
import BudgetBar from "@/components/budget/BudgetBar";
import PageHeader from "@/components/shared/PageHeader";

export default async function BudgetPage() {
  const { userId } = await requireUser();
  await ensureRecurring(userId); // record recurring expenses that are due
  const rows = await getBudgets(userId);

  // { ALL: 1500, Food: 400 }
  const initial: Record<string, number> = {};
  for (const row of rows) initial[row.category] = row.budget;

  return (
    <main className="page">
      <PageHeader title="🎯 Monthly budget" />

      {rows.length === 0 && <p className="muted">No budget set yet</p>}
      {rows.map((row) => (
        <section key={row.category} className="space-y-1.5">
          <p className="row text-sm">
            {categoryLabel(row.category)}
            <span className={row.spent > row.budget ? "text-rose-600" : ""}>{budgetLeft(row.spent, row.budget)}</span>
          </p>
          <BudgetBar spent={row.spent} budget={row.budget} />
          <p className="muted">{money(row.spent)} of {money(row.budget)}</p>
        </section>
      ))}

      <BudgetForm initial={initial} />
    </main>
  );
}
