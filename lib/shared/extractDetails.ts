import { MONTHS, MONTH_NAMES, addDays, monthRange, pad, today, isRealDate, guessCategory } from "@/lib/shared/utils";
import { CURRENCY_ALIASES } from "@/lib/currency/exchangeRates";

// split text into clean words
const getWords = (s: string) => s.split(/\s+/).map((w) => w.replace(/[,.?!]+$/, "")).filter(Boolean);
const padMsg = (s: string) => " " + getWords(s.toLowerCase()).join(" ") + " ";

export const has = (text: string, list: string[]) => list.some((x) => padMsg(text).includes(" " + x + " "));
export const startsWith = (text: string, list: string[]) => list.some((x) => padMsg(text).startsWith(" " + x + " "));

const CAT_WORDS: Record<string, string[]> = {
  Food: ["food", "dining", "meal", "meals", "eating"],
  Daily: ["daily", "groceries", "household"],
  Transport: ["transport", "transportation", "commute", "travel"],
  Fun: ["entertainment", "fun", "leisure"],
  Medical: ["medical", "health", "healthcare"],
  Clothing: ["clothing", "clothes", "fashion", "apparel"],
  Other: ["other", "others", "misc"],
};
const FILLER = ["spent", "bought", "paid", "for", "on", "log", "record", "add"];

// map currency aliases to code
const CURR_MAP = new Map<string, string>();
for (const code in CURRENCY_ALIASES) {
  for (const a of CURRENCY_ALIASES[code]) CURR_MAP.set(a, code);
}
const getCurr = (w = "") => CURR_MAP.get(w.toLowerCase()) || "";

// parse token like "10", "rm10", "10usd"
function parseMoneyToken(w: string) {
  const m = w.match(/^([^\d.]*)([\d.]+)([^\d.]*)$/);
  if (!m || isNaN(Number(m[2])) || (m[1] && m[3])) return null;
  const tag = m[1] + m[3];
  const curr = getCurr(tag);
  return tag && !curr ? null : { amount: Number(m[2]), currency: curr };
}

function findMoney(words: string[]) {
  const res = [];
  for (let i = 0; i < words.length; i++) {
    const tok = parseMoneyToken(words[i]);
    if (!tok) continue;
    let { amount, currency } = tok, start = i, end = i;
    if (!currency && getCurr(words[i - 1])) { currency = getCurr(words[i - 1]); start = i - 1; }
    else if (!currency && getCurr(words[i + 1])) { currency = getCurr(words[i + 1]); end = i + 1; }
    res.push({ amount, currency, start, end });
  }
  return res;
}

function splitMerchant(words: string[]) {
  for (let i = 0; i < words.length; i++) {
    const before = words.slice(0, i);
    const after = words.slice(i + 1).join(" ");
    if (["at", "from", "@"].includes(words[i].toLowerCase()) && after) return { merchant: after, others: before };
    if (words[i].startsWith("@") && words[i] !== "@") return { merchant: (words[i].slice(1) + " " + after).trim(), others: before };
  }
  return { merchant: "", others: words };
}

function findPeriod(text: string): { label: string; gte?: string; lt?: string } | null {
  if (has(text, ["this week"])) {
    const mon = addDays(today(), -((new Date(today()).getUTCDay() + 6) % 7));
    return { label: "this week", gte: mon, lt: addDays(mon, 7) };
  }
  if (has(text, ["last month"])) return { label: "last month", ...monthRange(-1) };
  if (has(text, ["this month"])) return { label: "this month", ...monthRange(0) };

  const cur = Number(today().slice(5, 7)) - 1;
  for (const w of getWords(text)) {
    const idx = w.length >= 3 ? MONTH_NAMES.findIndex((m) => m.toLowerCase().startsWith(w.toLowerCase())) : -1;
    if (idx >= 0) return { label: MONTHS[idx], ...monthRange(idx - cur) };
  }
  return has(text, ["all time", "overall", "everything"]) ? { label: "all time" } : null;
}

function parseEntry(text: string, category: string | null) {
  let date = today();
  const rest: string[] = [];
  for (const w of getWords(text)) {
    const m = w.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
    const d = w.toLowerCase() === "today" ? today()
      : w.toLowerCase() === "yesterday" ? addDays(today(), -1)
      : m && isRealDate(`${m[1]}-${pad(m[2])}-${pad(m[3])}`) ? `${m[1]}-${pad(m[2])}-${pad(m[3])}` : "";
    if (d) date = d; else rest.push(w);
  }

  const words = getWords(rest.join(" ").replace(/,/g, ""));
  const money = findMoney(words).pop();
  if (!money) return null;

  const left = splitMerchant(words.slice(0, money.start));
  const right = left.merchant ? { merchant: "", others: words.slice(money.end + 1) } : splitMerchant(words.slice(money.end + 1));
  const merchant = left.merchant || right.merchant || "Unknown";
  const name = [...left.others, ...right.others].filter((w) => !FILLER.includes(w.toLowerCase())).join(" ");
  const cat = category || guessCategory(`${name} ${merchant}`);

  return { date, merchant: merchant.slice(0, 100), amount: money.amount, currency: money.currency || "MYR", name: (name || cat).slice(0, 100), category: cat };
}

export function parse(raw: string) {
  const text = raw.trim().slice(0, 200);
  const words = getWords(text);
  const p = padMsg(text);
  const last = words[words.length - 1];
  const category = Object.keys(CAT_WORDS).find((c) => has(text, CAT_WORDS[c])) || null;

  // collect currencies without consecutive duplicates
  const currencies: string[] = [];
  for (const w of words) {
    const c = getCurr(w) || parseMoneyToken(w)?.currency;
    if (c && c !== currencies[currencies.length - 1]) currencies.push(c);
  }

  const lastN = p.match(/ last (\d+) /);
  const count = p.match(/ (\d+) (transactions?|records?|items?|entry|entries) /);
  const query = words.join(" ").match(/^(find|search|look up)( for)? (.+)$/i);
  const amtList = findMoney(getWords(text.replace(/,/g, "")));

  return {
    text,
    hasNumber: /\d/.test(text),
    endsWithNumber: last !== undefined && !isNaN(Number(last)),
    category,
    period: findPeriod(text),
    currencies,
    amount: amtList.length ? amtList[0].amount : 1,
    lastN: lastN ? Number(lastN[1]) : null,
    count: count ? Number(count[1]) : null,
    query: query ? query[3] : null,
    entry: parseEntry(text, category),
  };
}

export type Info = ReturnType<typeof parse>;
