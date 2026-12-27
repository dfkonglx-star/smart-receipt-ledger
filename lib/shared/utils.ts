// helper functions used across the app
const EMOJIS: Record<string, string> = { Food: "🍜", Daily: "🧴", Transport: "🚇", Fun: "🎮", Medical: "💊", Clothing: "👕", Other: "📦" };
export const CATEGORIES = Object.keys(EMOJIS);
export const emojiOf = (cat: string) => EMOJIS[cat] || EMOJIS.Other;
export const categoryLabel = (cat: string) => (cat === "ALL" ? "🎯 Overall" : `${emojiOf(cat)} ${cat}`);

// keywords to guess expense category
const KEYWORDS: Record<string, string[]> = {
  Food: ["breakfast", "lunch", "dinner", "brunch", "supper", "meal", "food", "coffee", "tea", "boba", "snack", "drink", "restaurant", "cafe", "starbucks", "mcdonald", "kfc", "pizza", "burger", "noodle", "rice", "nasi", "mee"],
  Daily: ["tissue", "detergent", "toothpaste", "shampoo", "soap", "supermarket", "grocery", "groceries", "mart"],
  Transport: ["taxi", "grab", "uber", "bus", "mrt", "lrt", "train", "petrol", "fuel", "parking", "toll", "flight", "fare"],
  Fun: ["movie", "cinema", "game", "concert", "netflix", "spotify", "ticket", "subscription"],
  Medical: ["medicine", "pharmacy", "hospital", "clinic", "doctor", "checkup", "dental"],
  Clothing: ["shirt", "shoes", "jacket", "dress", "pants", "jeans", "cloth", "hat", "sneaker"],
};

export function guessCategory(text: string) {
  const words = text.toLowerCase().split(/[^a-z0-9_]+/);
  for (const cat in KEYWORDS) {
    if (KEYWORDS[cat].some((kw) => words.some((w) => w.startsWith(kw)))) return cat;
  }
  return "Other";
}

export const money = (n: number) => "RM " + n.toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const formatNumber = (n: number) => n.toLocaleString("en-MY", { minimumFractionDigits: n >= 1 ? 2 : 4, maximumFractionDigits: n >= 1 ? 2 : 4 });
export const budgetLeft = (spent: number, budget: number) => (spent > budget ? `${money(spent - budget)} over` : `${money(budget - spent)} left`);

export const CHAT_SUGGESTIONS = ["spent this month", "lunch 20", "100 USD to MYR", "last 5 transactions"];

export async function api(url: string, method: string, body?: unknown) {
  const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || res.statusText);
  return data;
}

export const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const MONTHS = MONTH_NAMES.map((m) => m.slice(0, 3));

const toYmd = (d: Date) => d.toISOString().slice(0, 10);
export const pad = (n: number | string) => String(n).padStart(2, "0");
export const today = () => toYmd(new Date(Date.now() + 8 * 60 * 60 * 1000)); // UTC+8 for MY time

export function addDays(day: string, n: number) {
  const d = new Date(day);
  d.setUTCDate(d.getUTCDate() + n);
  return toYmd(d);
}

// 0 = this month, -1 = last month
export function monthStart(offset: number) {
  const d = new Date(today().slice(0, 7) + "-01");
  d.setUTCMonth(d.getUTCMonth() + offset);
  return toYmd(d);
}

export const monthRange = (offset: number) => ({ gte: monthStart(offset), lt: monthStart(offset + 1) });

// avoid JS auto-fixing Feb 30 to Mar 2
export function isRealDate(s: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s);
  return !isNaN(d.getTime()) && toYmd(d) === s;
}