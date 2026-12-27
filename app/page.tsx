import Link from "next/link";
import { signOut, prisma, requireUser } from "@/lib/shared/server";
import { getSums, getBudgets } from "@/lib/shared/spendingQueries";
import { ensureRecurring } from "@/lib/recurring/recordDueExpenses";
import { MONTHS, money, emojiOf, budgetLeft, monthRange, today } from "@/lib/shared/utils";
import BudgetBar from "@/components/budget/BudgetBar";
import ReceiptEditor from "@/components/receipt/ReceiptEditor";
import DeleteReceiptButton from "@/components/receipt/DeleteReceiptButton";

const NAV = [
  ["📊", "Ledger", "/ledger"],
  ["🎯", "Budget", "/budget"],
  ["🔁", "Recurring", "/recurring"],
  ["🤖", "Assistant", "/chat"],
  ["💱", "Convert", "/convert"],
];

export default async function Home() {
  const { userId, user } = await requireUser();
  await ensureRecurring(userId); // record recurring expenses that are due

  const receipts = await prisma.receipt.findMany({
    where: { userId },
    orderBy: { date: "desc" },
    take: 50,
    include: { items: true },
  });

  const month = monthRange(0);
  const monthName = MONTHS[Number(today().slice(5, 7)) - 1];
  const sums = await getSums(userId, month);
  const receiptCount = await prisma.receipt.count({ where: { userId, date: month } });
  const budgets = await getBudgets(userId);
  const overall = budgets.find((budget) => budget.category === "ALL"); // budget for everything

  async function logout() {
    "use server";
    await signOut({ redirectTo: "/login" });
  }

  return (
    <main className="page mb-24">
      <header className="row">
        <div>
          <h1>HOME</h1>
          <p className="muted">Hi, {user.name || "friend"} 👋</p>
        </div>
        <form action={logout}>
          <button className="link">Sign out</button>
        </form>
      </header>

      <section>
        <p className="row text-sm">{monthName} receipts <span>{receiptCount}</span></p>
        <p className="row total">TOTAL <span>{money(sums.total)}</span></p>
        {overall && (
          <Link href="/budget" className="mt-3 block space-y-1">
            <BudgetBar spent={overall.spent} budget={overall.budget} />
            <p className="muted">{budgetLeft(overall.spent, overall.budget)} · budget {money(overall.budget)}</p>
          </Link>
        )}
      </section>

      <nav className="grid grid-cols-5 gap-y-5 text-center text-xs">
        {NAV.map(([icon, label, href]) => (
          <Link key={href} href={href}>
            <p className="mb-1 text-3xl">{icon}</p>
            {label}
          </Link>
        ))}
      </nav>

      {receipts.length === 0 && <p className="muted">No receipts yet. Tap the button below to add one.</p>}
      {receipts.map((receipt) => (
        <details key={receipt.id} className="text-sm">
          <summary className="row cursor-pointer gap-3">
            <span className="min-w-0 truncate">{receipt.merchant}<br /><span className="muted">{receipt.date}</span></span>
            <b className="shrink-0">{money(receipt.total)}</b>
          </summary>

          <div className="mt-3 space-y-2">
            {receipt.origCurrency && receipt.origAmount !== null && (
              <p className="muted">💱 Paid {receipt.origAmount.toFixed(2)} {receipt.origCurrency}</p>
            )}
            {receipt.items.map((item) => (
              <p key={item.id} className="row gap-3">
                <span className="truncate">{emojiOf(item.category)} {item.name} ×{item.quantity}</span>
                <span className="shrink-0">{money(item.price)}</span>
              </p>
            ))}
            <div className="flex justify-end gap-4">
              <ReceiptEditor className="link" receipt={receipt}>Edit</ReceiptEditor>
              <DeleteReceiptButton id={receipt.id} />
            </div>
          </div>
        </details>
      ))}

      <ReceiptEditor className="add-btn">📷 Add receipt</ReceiptEditor>
    </main>
  );
}
