import { prisma } from "@/lib/shared/server";
import { addDays, monthStart, pad, today } from "@/lib/shared/utils";

// Runs when a page opens, records the expense if the day has come
export async function ensureRecurring(userId: string) {
  const rules = await prisma.recurring.findMany({ where: { userId } });
  const day = today();
  const thisMonth = day.slice(0, 7); // "2026-11"
  const lastDay = Number(addDays(monthStart(1), -1).slice(8, 10)); // last day of this month

  for (const rule of rules) {
    if (rule.lastRun === thisMonth) continue; // already recorded
    const dueDay = Math.min(rule.dayOfMonth, lastDay); // day 31 becomes 30 in November
    if (Number(day.slice(8, 10)) < dueDay) continue; // not yet

    // Update lastRun first, so 2 page loads will not record twice
    const { count } = await prisma.recurring.updateMany({ where: { id: rule.id, lastRun: rule.lastRun }, data: { lastRun: thisMonth } });
    if (count === 0) continue;
    await prisma.receipt.create({
      data: {
        userId,
        merchant: rule.name,
        date: thisMonth + "-" + pad(dueDay),
        total: rule.amount,
        items: { create: [{ name: rule.name, price: rule.amount, quantity: 1, category: rule.category }] },
      },
    });
  }
}
