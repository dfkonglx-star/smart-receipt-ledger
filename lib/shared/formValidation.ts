// check form data from the browser before saving
import { CATEGORIES, isRealDate } from "@/lib/shared/utils";

export function readReceipt(body: any) {
  if (!body || typeof body !== "object") return { error: "Invalid request" };

  const merchant = String(body.merchant || "").trim();
  if (!merchant || merchant.length > 100) return { error: "Please enter a merchant name (max 100 characters)" };

  const date = String(body.date);
  if (!isRealDate(date)) return { error: "Invalid date" };
  if (!Array.isArray(body.items) || !body.items.length || body.items.length > 100) return { error: "Please add 1–100 items" };

  const items = [];
  let total = 0;

  for (const row of body.items) {
    const name = String(row.name || "").trim();
    const price = Math.round(Number(row.price) * 100) / 100;
    const quantity = Math.round(Number(row.quantity || 1)); // round float qty

    if (!name || name.length > 100) return { error: "Item name is required (max 100 characters)" };
    if (!(price >= 0 && price <= 1e9)) return { error: `Invalid price for "${name}"` };
    if (!(quantity >= 1 && quantity <= 999)) return { error: `Invalid quantity for "${name}"` };

    const category = CATEGORIES.includes(row.category) ? row.category : "Other";
    items.push({ name, price, quantity, category });
    total += price * quantity;
  }

  // clear foreign currency fields since form only takes RM
  const receipt: any = { merchant, date, total: Math.round(total * 100) / 100, origCurrency: null, origAmount: null };
  return { receipt, items };
}

// empty or 0 = no budget
export function readBudgets(body: any) {
  if (!body?.budgets || typeof body.budgets !== "object") return { error: "Invalid request" };

  const budgets = [];
  for (const category of ["ALL", ...CATEGORIES]) {
    const amount = Number(body.budgets[category] || 0);
    if (amount === 0) continue;
    if (!(amount > 0 && amount <= 1e9)) return { error: "Invalid budget amount" };
    budgets.push({ category, amount });
  }
  return { budgets };
}

export function readRecurring(body: any) {
  const name = String(body?.name || "").trim();
  const amount = Number(body?.amount);
  const dayOfMonth = Math.round(Number(body?.dayOfMonth));
  const category = CATEGORIES.includes(body?.category) ? body.category : "Other";
  if (!name || name.length > 100 || !(amount > 0 && amount <= 1e9) || !(dayOfMonth >= 1 && dayOfMonth <= 31)) {
    return { error: "Invalid recurring expense" };
  }
  return { rule: { name, amount, category, dayOfMonth } };
}