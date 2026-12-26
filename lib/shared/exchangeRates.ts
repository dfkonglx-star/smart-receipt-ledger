// Exchange rates, 1 MYR = ?
export type Rates = { rates: Record<string, number>; live: boolean; updated: string };

const FALLBACK: Record<string, number> = {
  MYR: 1, USD: 0.2125, SGD: 0.2845, CNY: 1.53, EUR: 0.2, GBP: 0.17, JPY: 32, THB: 7.5,
  IDR: 3500, AUD: 0.33, HKD: 1.65, KRW: 300, TWD: 6.9, INR: 17.8, VND: 5400,
};

export const CURRENCY_NAMES: Record<string, string> = {
  MYR: "Malaysian Ringgit", USD: "US Dollar", SGD: "Singapore Dollar", CNY: "Chinese Yuan",
  EUR: "Euro", GBP: "British Pound", JPY: "Japanese Yen", THB: "Thai Baht",
  IDR: "Indonesian Rupiah", AUD: "Australian Dollar", HKD: "Hong Kong Dollar", KRW: "Korean Won",
  TWD: "New Taiwan Dollar", INR: "Indian Rupee", VND: "Vietnamese Dong",
};

// Words for each currency in chatbot
export const CURRENCY_ALIASES: Record<string, string[]> = {
  MYR: ["myr", "rm", "ringgit"],
  USD: ["usd", "us$", "$", "dollar", "dollars"],
  SGD: ["sgd", "s$"],
  CNY: ["cny", "rmb", "yuan"],
  EUR: ["eur", "euro", "euros", "€"],
  GBP: ["gbp", "pound", "pounds", "£"],
  JPY: ["jpy", "yen", "¥"],
  THB: ["thb", "baht"],
  IDR: ["idr", "rupiah"],
  AUD: ["aud"],
  HKD: ["hkd"],
  KRW: ["krw", "won"],
  TWD: ["twd"],
  INR: ["inr", "rupee", "rupees"],
  VND: ["vnd", "dong"],
};

let cache: Rates | null = null;
let cacheTime = 0;

// Live rates are kept for 1 hour, use FALLBACK when offline
export async function getRates(): Promise<Rates> {
  if (cache && Date.now() - cacheTime < 3600 * 1000) return cache;
  try {
    const result = await fetch("https://open.er-api.com/v6/latest/MYR", { signal: AbortSignal.timeout(2500) });
    const j = await result.json();
    if (j.result === "success") {
      cache = { rates: { ...FALLBACK, ...j.rates }, live: true, updated: String(j.time_last_update_utc).slice(0, 16) };
      cacheTime = Date.now();
      return cache;
    }
  } catch {}
  return { rates: FALLBACK, live: false, updated: "" };
}

export const convert = (rates: Rates, amount: number, from: string, to: string) => (amount / rates.rates[from]) * rates.rates[to];
