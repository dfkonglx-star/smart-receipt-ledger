import { prisma } from "@/lib/shared/server";
import { getSums, getBudgets, getLedgerRows } from "@/lib/shared/spendingQueries";
import { CATEGORIES, CHAT_SUGGESTIONS, emojiOf, categoryLabel, money, formatNumber, budgetLeft, addDays, monthRange, today } from "@/lib/shared/utils";
import { CURRENCY_NAMES, convert, getRates } from "@/lib/currency/exchangeRates";
import { parse, has, startsWith, Info } from "@/lib/chatbot/extractDetails";

// Define help text, default time range and formatter for expense message
const HELP = `I'm your expense assistant. I can:
📝 Record: "lunch 25", "taxi 12 yesterday", "taxi 12.5 2026-11-20", "coffee 18 at Starbucks" (no "at" → merchant Unknown)
💱 Foreign currency: "lunch 10 USD", "coffee 5 sgd" (auto-converted to RM)
🔄 Exchange rates: "100 USD to MYR", "exchange rates"
📊 Totals: "how much did I spend this month", "food last month"
📋 List: "last 5 transactions", "this week history"
🥧 Breakdown: "category breakdown this month"
🔍 Search: "find starbucks"
🎯 Budget: "how is my budget"
💡 Insights: "biggest expense this month", "average per day", "compare with last month"
↩️ Undo: "undo" removes the latest entry`;

const getPeriod = (info: Info) => info.period || { label: "this month", ...monthRange(0) };
// Format single expense item for chat display
const fmt = (x: { date: string; name: string; category: string; quantity: number; subtotal: number }) =>
  `${x.date} ${emojiOf(x.category)} ${x.name}${x.quantity > 1 ? " ×" + x.quantity : ""}  ${money(x.subtotal)}`;

// Main chatbot function: receive user message and parse input
export async function handleMessage(userId: string, raw: string): Promise<{ reply: string; suggestions?: string[] }> {
  const info = parse(raw);
  const msg = info.text;

  // Reply help message when user greets or asks for help
  if (msg === "?" || startsWith(msg, ["help", "hi", "hello", "hey", "what can you do", "how do i"])) {
    return { reply: HELP, suggestions: CHAT_SUGGESTIONS };
  }

  // Remove the latest expense record to undo entry
  if (startsWith(msg, ["undo", "revert", "delete last", "remove last"])) {
    const last = await prisma.receipt.findFirst({ where: { userId }, orderBy: { createdAt: "desc" } });
    if (!last) return { reply: "Nothing to undo." };
    await prisma.receipt.delete({ where: { id: last.id } });
    return { reply: `Undone: ${last.merchant}  ${money(last.total)} (${last.date})` };
  }

  // Show budget usage for each spending category
  if (has(msg, ["budget", "budgets"])) {
    const rows = await getBudgets(userId);
    if (!rows.length) return { reply: 'No budget set yet. Open "Budget" on the home page to set one.' };
    const lines = rows.map((r) => `${categoryLabel(r.category)}  ${money(r.spent)} / ${money(r.budget)}  ${r.spent > r.budget ? "⚠️ " : ""}${budgetLeft(r.spent, r.budget)}`);
    return { reply: ["This month's budget:", ...lines].join("\n") };
  }

  // Search expense records by keyword
  if (info.query) {
    const items = await getLedgerRows(userId, { q: info.query });
    if (!items.length) return { reply: `Nothing found for "${info.query}".` };
    const total = items.reduce((s, x) => s + x.subtotal, 0);
    const lines = items.slice(0, 8).map(fmt);
    if (items.length > 8) lines.push("…");
    return { reply: [`${items.length} match${items.length > 1 ? "es" : ""}, total ${money(total)}:`, ...lines].join("\n") };
  }

  // Return top 3 most expensive expenses in selected time
  if (has(msg, ["biggest", "largest", "highest", "most expensive", "top expense"])) {
    const p = getPeriod(info);
    const items = await getLedgerRows(userId, { range: p });
    if (!items.length) return { reply: `No records for ${p.label}.` };
    items.sort((a, b) => b.subtotal - a.subtotal);
    return { reply: [`Top 3 expenses (${p.label}):`, ...items.slice(0, 3).map((x, i) => `${i + 1}. ${fmt(x)}`)].join("\n") };
  }

  // Calculate average daily spending
  if (has(msg, ["average", "avg", "per day", "a day"])) {
    const p = getPeriod(info);
    const sums = await getSums(userId, p);
    const first = p.gte ? null : await prisma.receipt.findFirst({ where: { userId }, orderBy: { date: "asc" } });
    const start = p.gte || (first ? first.date : today());
    const tmr = addDays(today(), 1);
    const end = p.lt && p.lt < tmr ? p.lt : tmr;
    const days = Math.max(1, (Date.parse(end) - Date.parse(start)) / 86400000);
    return { reply: `${p.label}: ${money(sums.total)} over ${days} day${days === 1 ? "" : "s"} — about ${money(sums.total / days)} per day.` };
  }

  // Compare spending between this month and last month
  if (has(msg, ["compare", "compared", "vs last month", "than last month"])) {
    const cur = await getSums(userId, monthRange(0));
    const prev = await getSums(userId, monthRange(-1));
    if (!cur.total && !prev.total) return { reply: "No records in either month." };
    const diff = cur.total - prev.total;
    const pct = prev.total > 0 ? ` (${Math.round((Math.abs(diff) / prev.total) * 100)}%)` : "";
    const lines = [`This month ${money(cur.total)}, last month ${money(prev.total)}.`, `You spent ${money(Math.abs(diff))}${pct} ${diff > 0 ? "more" : "less"} than last month.`];
    let maxCat = "", maxDiff = 0;
    for (const c of CATEGORIES) {
      const d = (cur.categoryTotals.get(c) || 0) - (prev.categoryTotals.get(c) || 0);
      if (Math.abs(d) > Math.abs(maxDiff)) { maxCat = c; maxDiff = d; }
    }
    if (maxCat) lines.push(`Biggest change: ${categoryLabel(maxCat)} ${maxDiff > 0 ? "+" : "-"}${money(Math.abs(maxDiff))}`);
    return { reply: lines.join("\n") };
  }

  // Handle exchange rate check and currency conversion
  const isRate =
    (has(msg, ["rate", "rates"]) && !info.endsWithNumber) ||
    (info.currencies.length >= 2 && (msg.includes("=") || has(msg, ["rate", "rates", "exchange", "convert", "to", "in", "how much"]))) ||
    (info.currencies.length === 1 && (msg.includes("=") || has(msg, ["convert", "how much is"])) && !has(msg, ["spend", "spent"]));
  if (isRate) {
    const rates = await getRates();
    const note = rates.live ? `(live rates, updated ${rates.updated} UTC)` : "(offline reference rates — may differ from live)";
    if (!info.currencies.length) {
      const list = ["USD", "SGD", "CNY", "EUR", "GBP", "JPY"];
      const lines = list.map((c) => `1 ${c} (${CURRENCY_NAMES[c]}) = RM ${formatNumber(convert(rates, 1, c, "MYR"))}`);
      return { reply: ["Common rates (vs MYR):", ...lines, note].join("\n"), suggestions: CHAT_SUGGESTIONS };
    }
    const from = info.currencies[0];
    const to = info.currencies[1] || (from === "MYR" ? "USD" : "MYR");
    return {
      reply: [
        `💱 ${formatNumber(info.amount)} ${from} = ${formatNumber(convert(rates, info.amount, from, to))} ${to}`,
        `${CURRENCY_NAMES[from]} → ${CURRENCY_NAMES[to]}`,
        `1 ${from} = ${formatNumber(convert(rates, 1, from, to))} ${to}`,
        note,
      ].join("\n"),
      suggestions: CHAT_SUGGESTIONS,
    };
  }

  // Show spending breakdown by category with percentage
  if (has(msg, ["breakdown", "by category", "categories", "percent", "share"])) {
    const p = getPeriod(info);
    const sums = await getSums(userId, p);
    if (!sums.total) return { reply: `No spending records for ${p.label}.` };
    const cats = [...sums.categoryTotals].filter(([, a]) => a > 0).sort((a, b) => b[1] - a[1]);
    return { reply: [`Total for ${p.label}: ${money(sums.total)}`, ...cats.map(([c, a]) => `${categoryLabel(c)}  ${money(a)}  ${Math.round((a / sums.total) * 100)}%`)].join("\n") };
  }

  // List recent expense records
  if (!has(msg, ["how much"]) && (info.lastN !== null || has(msg, ["recent", "latest", "list", "details", "history", "records", "transactions", "entries"]))) {
    const take = Math.min(30, info.lastN || info.count || 10);
    const items = await getLedgerRows(userId, { range: info.period, category: info.category, take });
    if (!items.length) return { reply: "No records found." };
    const title = `${info.period ? info.period.label + " " : ""}${info.category ? categoryLabel(info.category) + " " : ""}latest ${items.length}:`;
    return { reply: [title, ...items.map(fmt)].join("\n") };
  }

  // Calculate total spending for selected time and category
  if (!info.hasNumber && ((info.category && info.period) || has(msg, ["how much", "total", "spent", "spend", "spending", "expense"]))) {
    const p = getPeriod(info);
    const sums = await getSums(userId, p, info.category);
    return {
      reply: `You spent ${money(sums.total)}${info.category ? " on " + categoryLabel(info.category) : ""} (${p.label}, ${sums.count} item${sums.count === 1 ? "" : "s"}).`,
      suggestions: ["breakdown this month", "last 5 transactions"],
    };
  }

  // Create new expense entry, to auto convert foreign currency to MYR
  if (info.hasNumber) {
    if (!info.entry || info.entry.amount <= 0) return { reply: 'Cannot read the amount. Try "lunch 25".' };
    const { name, merchant, date, category, amount, currency } = info.entry;
    const isFx = currency !== "MYR";
    let total = amount, fxLine = "";
    if (isFx) {
      const rates = await getRates();
      const rate = convert(rates, 1, currency, "MYR");
      total = Math.round(amount * rate * 100) / 100;
      fxLine = `\n💱 ${formatNumber(amount)} ${currency} ≈ ${money(total)} (1 ${currency} = RM ${formatNumber(rate)}${rates.live ? "" : ", offline reference rate"})`;
    }
    await prisma.receipt.create({
      data: {
        userId, merchant, date, total,
        origCurrency: isFx ? currency : null,
        origAmount: isFx ? amount : null,
        items: { create: [{ name, price: total, quantity: 1, category }] },
      },
    });
    return {
      reply: `✅ Saved: ${emojiOf(category)} ${name} @ ${merchant}  ${money(total)}${fxLine}\nDate ${date} · Category ${category}\nWrong category? Reply "undo" to remove it.`,
      suggestions: ["undo", "spent this month"],
    };
  }

  // If no matching rule,fallback reply
  return { reply: "Sorry, I did not understand that 🤔\n" + HELP, suggestions: CHAT_SUGGESTIONS };
}
