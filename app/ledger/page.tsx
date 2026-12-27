import Link from "next/link";
import { requireUser } from "@/lib/shared/server";
import { getLedgerRows, getLedgerMonths } from "@/lib/shared/spendingQueries";
import { ensureRecurring } from "@/lib/recurring/recordDueExpenses";
import { CATEGORIES, categoryLabel, money } from "@/lib/shared/utils";
import PageHeader from "@/components/shared/PageHeader";

export default async function LedgerPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { userId } = await requireUser();
  await ensureRecurring(userId); // record recurring expenses that are due
  const { q = "", category = "", month = "" } = await searchParams;
  const months = await getLedgerMonths(userId);
  const activeMonth = months.includes(month) ? month : "";
  const rows = await getLedgerRows(userId, { month: activeMonth, category, q });

  let total = 0;
  for (const row of rows) total += row.subtotal;

  return (
    <main className="page max-w-5xl">
      <PageHeader title="📊 Ledger table" />

      {/* key resets the inputs when filter changes */}
      <form key={q + "|" + category + "|" + activeMonth} className="flex flex-wrap items-center gap-2">
        <input name="q" defaultValue={q} placeholder="Search merchant or item" className="min-w-0 flex-1 basis-48" />
        <select name="month" defaultValue={activeMonth} className="w-auto">
          <option value="">All months</option>
          {months.map((m) => <option key={m}>{m}</option>)}
        </select>
        <select name="category" defaultValue={category} className="w-auto">
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <button className="btn">Filter</button>
        <Link href="/ledger" className="link">Clear</Link>
      </form>

      <section>
        <p className="row text-sm">Entries <span>{rows.length}</span></p>
        <p className="row total">TOTAL <span>{money(total)}</span></p>
        <p className="muted">Sum of items, may differ slightly from the amount paid (tax, discounts).</p>
      </section>

      <div className="overflow-x-auto">
        <table className="ledger-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Merchant</th>
              <th>Item</th>
              <th>Category</th>
              <th>Price</th>
              <th>Qty</th>
              <th>Subtotal</th>
              <th>Original</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td className="whitespace-nowrap">{row.date}</td>
                <td>{row.merchant}</td>
                <td>{row.name}</td>
                <td className="whitespace-nowrap">{categoryLabel(row.category)}</td>
                <td>{row.price.toFixed(2)}</td>
                <td>{row.quantity}</td>
                <td>{row.subtotal.toFixed(2)}</td>
                <td className="muted whitespace-nowrap">{row.orig}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
