// get spending, budgets and ledger from db
import { prisma } from "@/lib/shared/server";
import { monthRange } from "@/lib/shared/utils";

type Range = { gte?: string; lt?: string } | null;

// calc total spent and group by category
export async function getSums(userId: string, range?: Range, category?: string | null) {
  const rows = await prisma.receiptItem.findMany({
    where: { receipt: { userId, date: { gte: range?.gte, lt: range?.lt } }, category: category || undefined },
  });
  const categoryTotals = new Map<string, number>();
  let total = 0;

  for (const r of rows) {
    const amt = r.price * r.quantity;
    total += amt;
    categoryTotals.set(r.category, (categoryTotals.get(r.category) || 0) + amt);
  }
  return { total, count: rows.length, categoryTotals };
}

// get budgets for this month, keep ALL first
export async function getBudgets(userId: string) {
  const list = await prisma.budget.findMany({ where: { userId } });
  const { total, categoryTotals } = await getSums(userId, monthRange(0));

  const rows = list.map((b) => ({ category: b.category, budget: b.amount, spent: b.category === "ALL" ? total : categoryTotals.get(b.category) || 0 }));
  return [...rows.filter((r) => r.category === "ALL"), ...rows.filter((r) => r.category !== "ALL")];
}

// get ledger items, newest first
export async function getLedgerRows(userId: string, { month = "", range, category, q = "", take = 5000 }: { month?: string; range?: Range; category?: string | null; q?: string; take?: number }) {
  const where: any = { receipt: { userId, date: month ? { startsWith: month } : { gte: range?.gte, lt: range?.lt } }, category: category || undefined };
  q = q.trim().slice(0, 100);
  if (q) where.OR = [{ name: { contains: q, mode: "insensitive" } }, { receipt: { merchant: { contains: q, mode: "insensitive" } } }];

  const items = await prisma.receiptItem.findMany({
    where,
    include: { receipt: true },
    orderBy: [{ receipt: { date: "desc" } }, { receipt: { createdAt: "desc" } }],
    take,
  });

  return items.map(({ receipt, ...item }) => ({
    ...item,
    date: receipt.date,
    merchant: receipt.merchant,
    subtotal: item.price * item.quantity,
    orig: receipt.origCurrency && receipt.origAmount ? `${receipt.origAmount.toFixed(2)} ${receipt.origCurrency} @${(receipt.total / receipt.origAmount).toFixed(4)}` : "",
  }));
}

// months with records, newest first
export async function getLedgerMonths(userId: string) {
  const list = await prisma.receipt.findMany({ where: { userId }, select: { date: true }, orderBy: { date: "desc" } });
  return [...new Set(list.map((r) => r.date.slice(0, 7)))];
}