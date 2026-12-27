import { prisma } from "@/lib/shared/server";
import { addDays, monthStart, pad, today } from "@/lib/shared/utils";

// Runs when a page opens; records the expense once its due day has arrived
export async function ensureRecurring(userId: string) {
  const rules = await prisma.recurring.findMany({ where: { userId } });
  const day = today();
  const thisMonth = day.slice(0, 7); // current month, used as the monthly marker
  const lastDay = Number(addDays(monthStart(1), -1).slice(8, 10)); // last day of the current month
  for (const rule of rules) {
    if (rule.lastRun === thisMonth) continue; // already recorded this month
    const dueDay = Math.min(rule.dayOfMonth, lastDay); // cap the due day at the last day of the month
    if (Number(day.slice(8, 10)) < dueDay) continue; // the due day has not arrived yet
    // Update lastRun first, so two page loads will not record twice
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
