// find merchant, date, items and total in ocr text
import { MONTHS, isRealDate, pad } from "@/lib/shared/utils";

type OcrItem = { name: string; price: string; quantity: string };
type OcrResult = { merchant: string; date: string; items: OcrItem[]; total: number };

const TOTAL_ONLY = "Receipt total";
const SUBTOTAL_RE = /^(sub\s*-?\s*t[o0]tal|total\s*sales|total\s*\(?exc)/i;
const TOTAL_RE = /^(grand\s*)?t[o0]tal\b|^amount\s*(due|payable)\b|^nett?\b/i;
const NOT_TOTAL_RE = /^total\s*(no\b|qty|quantity|items?\b|pcs|units?\b|disc|sav|tax|sst|gst|points?|round)/i;
const SKIP_RE = /^(tax|sst|gst|vat|service|rounding|round|adj|discount|disc|cash|change|tender|balance|payment|paid|visa|master|card|debit|credit|voucher|points?|member|amount|wallet|fee|qty|tel|fax|date|time|table|order|counter|cashier|invoice|receipt|thank|no)\b/i;
// "Card Holder" is an item, "Card Payment" is not
const MAYBE_ITEM_RE = /^(card|round|table|date|time|order|counter|master)\s+[A-Za-z]{3}/i;
const PAY_LINE_RE = /\s(card|payment|paid|due|adj\w*|disc\w*|amount|number|total|type|rounding|change|balance|fee|tax|sst)\b/i;
const PRICE_RE = /^\d{1,6}\.\d{1,2}$/;
const NUMBER_RE = /^\d{1,6}(\.\d{1,2})?$/;

// lines at the top that are not the shop name
const NOT_SHOP_RE = /\b(receipt|invoice|tel|fax|phone|www|https?|cashier|welcome)\b|@|\d\.\d\d\s*$/i;
const MAYBE_SHOP_RE = /\b(tax|date|time|table|order|counter|address|jalan|jln|lorong|taman|bandar|persiaran|lot|street|road|always|prices?|everyday|your)\b/i;
const SHOP_WORD_RE = /\b(mart|supermarket|restoran|restaurant|kedai|cafe|kopitiam|bakery|pharmacy|farmasi|store|shop|sdn|bhd)\b/i;

const APPS = [
  { word: /touch\s*'?\s*n\s*go/i, name: "Touch 'n Go eWallet" },
  { word: /\btng\b/i, name: "Touch 'n Go eWallet" },
  { word: /grab\s*pay/i, name: "GrabPay" },
  { word: /\bboost\b/i, name: "Boost" },
  { word: /shopee\s*pay/i, name: "ShopeePay" },
  { word: /duit\s*now/i, name: "DuitNow" },
];
const PAY_WORDS = [/e-?wallet/i, /transaction\s*(no|id|number|details|type)/i, /reference\s*(no|id|number)/i, /\bsuccessful\b/i, /payment\s*method/i];
const MERCHANT_RE = /^(merchant\s*name|merchant|paid\s*to|pay\s*to|transfer\s*to|recipient\s*name|recipient|receiver|payee|to)\b\s*:?\s*/i;

function countLetters(s: string) {
  return s.replace(/[^A-Za-z]/g, "").length;
}

function isSkipLine(label: string) {
  if (MAYBE_ITEM_RE.test(label) && !PAY_LINE_RE.test(label)) return false;
  return SKIP_RE.test(label);
}

// false for ocr junk like "A$00 1 ae" or "SRT.2"
function looksLikeName(name: string) {
  if (/^\S+\.\d$/.test(name)) return false;
  return /[A-Za-z]{3}/.test(name) || (countLetters(name) >= 2 && /^[A-Za-z ]+$/.test(name));
}

// fix weird ocr typos like 1O.5O or commas in prices
function cleanLine(line: string) {
  line = line.replace(/[–—]/g, "-").replace(/(\d),(\d{3}\.\d{2})/g, "$1$2"); // "1,234.50" to "1234.50"
  line = line.replace(/(\d) ?[.,] ?(\d{2})\b/g, "$1.$2"); // "10 , 50" to "10.50"
  line = line.trim().replace(/(\d\.\d{2}) ?(SR|ZRL?|TX|[STZEN*])$/, "$1"); // "7.50 SR" to "7.50"
  // "2 @ 5.00" with no line total to "2 5.00 10.00"
  line = line.replace(/(^| )(\d{1,3}) ?[x@] ?(?:RM ?)?(\d+\.\d{2})$/i, (_, space, quantity, price) => `${space}${quantity} ${price} ${(quantity * price).toFixed(2)}`);
  line = line.replace(/(^| )(\d{1,3}) ?(x|@|pcs?|units?) ?(?=(RM ?)?\d+\.\d{2}\b)/i, "$1$2 "); // "2 x 8.00" to "2 8.00"
  line = line.replace(/(\d\.\d{2}) ?x ?(\d{1,3}) /i, "$1 $2 "); // "8.00 x 2" to "8.00 2"
  const words = [];
  for (let word of line.split(/\s+/)) {
    if (!word || word === "|" || word.toUpperCase() === "RM") continue;
    if (/^RM\d/i.test(word)) word = word.slice(2);
    if (/^[0-9OoIl|SB]+\.[0-9OoIl|SB]{1,2}$/.test(word) && /\d/.test(word)) {
      word = word.replace(/[Oo]/g, "0").replace(/[Il|]/g, "1").replace(/S/g, "5").replace(/B/g, "8");
    }
    words.push(word);
  }
  return words.join(" ");
}

// "2 5.50 11.00" = quantity 2, price 5.50, line total 11.00
function findPrice(numbers: string[]) {
  const end = numbers.findLastIndex((n) => PRICE_RE.test(n) && Number(n) > 0);
  if (end < 0) return null;
  const lineTotal = Number(numbers[end]);
  for (let i = 0; i < end - 1; i++) {
    const a = numbers[i], b = numbers[i + 1];
    if (Math.abs(Number(a) * Number(b) - lineTotal) >= 0.015) continue;
    if (PRICE_RE.test(a) && /^\d{1,3}$/.test(b)) return { lineTotal, price: Number(a), quantity: Number(b) };
    if (/^\d{1,3}$/.test(a) && PRICE_RE.test(b)) return { lineTotal, price: Number(b), quantity: Number(a) };
  }
  return { lineTotal, price: lineTotal, quantity: 1 };
}

// "2 Nasi Lemak" 16.00 = quantity 2, price 8.00
function splitQuantity(name: string, price: number) {
  const match = name.match(/^(\d{1,2}) ?x? +(?=[A-Za-z])/i) || name.match(/ x ?(\d{1,2})$/i); // or "Nasi Lemak x2"
  const quantity = match ? Number(match[1]) : 0;
  const cents = Math.round(price * 100);
  const isQuantity = quantity === 1 || (quantity > 1 && cents % quantity === 0 && cents / quantity >= 100); // not "7 Up 3.00"
  if (!match || !isQuantity) return { name, price, quantity: 1 };
  return { name: name.replace(match[0], ""), price: cents / quantity / 100, quantity };
}

// rows numbered 1, 2, 3 are not quantities
function hasRowNumbers(text: string) {
  const rows = text.split("\n").filter((line) => /^\s*\d{1,2} +[A-Za-z].*\d\.\d{2}/.test(line));
  return rows.length >= 3 && rows.every((row, i) => parseInt(row) === i + 1);
}

function parseItems(text: string) {
  const isNumbered = hasRowNumbers(text);
  const items: OcrItem[] = [];
  let subtotal = 0, total = 0, itemsDone = false, waitTotal = false, nameLine = "";
  for (const line of text.split("\n").map(cleanLine)) {
    if (!line) continue;
    // split into name and the numbers at the end
    const words = line.split(" ");
    let nameEnd = words.length;
    while (nameEnd > 0 && NUMBER_RE.test(words[nameEnd - 1])) nameEnd--;
    const name = words.slice(0, nameEnd).join(" ");
    const found = findPrice(words.slice(nameEnd));
    const label = line.replace(/^[^A-Za-z]+/, "");
    const isSubtotal = SUBTOTAL_RE.test(label);
    const isCount = NOT_TOTAL_RE.test(label); // "Total Qty 2"
    const isTotal = !isSubtotal && !isCount && TOTAL_RE.test(label);
    if (isSubtotal || isTotal || isCount) itemsDone = true;
    if (isSubtotal && found) subtotal = found.lineTotal;
    const isNextLine = waitTotal && !name; // "TOTAL" above "12.00"
    if ((isTotal || isNextLine) && found && !total) total = found.lineTotal;
    waitTotal = isTotal && !found;
    if (itemsDone) continue;

    const isSkip = isSkipLine(label);
    if (!found || isSkip) {
      nameLine = !isSkip && countLetters(line) >= 2 ? line : "";
      continue;
    }
    // some receipts print the name on the line above
    const noName = !looksLikeName(name) || /^\d+\.\d{1,2} /.test(line);
    let itemName = noName && nameLine ? nameLine : name;
    itemName = itemName.replace(/^\d{5,}\s*/, "").replace(/^[^A-Za-z0-9]+/, "").replace(/[^A-Za-z0-9)]+$/, "").slice(0, 100);
    if (isNumbered) itemName = itemName.replace(/^\d{1,2} +/, "");
    const item = found.quantity === 1 ? splitQuantity(itemName, found.price) : { ...found, name: itemName };
    const isValid = countLetters(item.name) >= 2 && item.price > 0 && item.price <= 100000;
    if (isValid) items.push({ name: item.name, price: item.price.toFixed(2), quantity: String(item.quantity) });
    nameLine = "";
  }

  if (!total) total = subtotal;
  if (!items.length && total > 0) items.push({ name: TOTAL_ONLY, price: total.toFixed(2), quantity: "1" });
  return { items, total };
}

function parseEwallet(text: string) {
  const lines = text.split("\n").filter((line) => line.trim());
  const app = APPS.find((app) => app.word.test(text));
  let merchant = app ? app.name : "E-wallet payment";
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].replace(/^[^A-Za-z]+/, "");
    if (!MERCHANT_RE.test(line)) continue;
    let name = line.replace(MERCHANT_RE, "").trim();
    if (countLetters(name) < 2 && i + 1 < lines.length) name = lines[i + 1].trim();
    if (countLetters(name) >= 2) { merchant = name.replace(/\s+/g, " ").slice(0, 100); break; }
  }

  for (const line of lines) {
    if (/balance|fee|cashback|reward|points?|limit/i.test(line)) continue;
    const match = line.match(/RM\s*-?\s*(\d[\d,]*\.\d{2})/i);
    const total = match ? Number(match[1].replace(/,/g, "")) : 0;
    if (total > 0) return { merchant, items: [{ name: merchant, price: total.toFixed(2), quantity: "1" }], total };
  }
  return null;
}

function guessMerchant(text: string) {
  const lines = text.split("\n").filter((line) => line.trim());
  for (let line of lines.slice(0, 8)) {
    line = line.replace(/\([^)]*\d[^)]*\)/g, ""); // remove "(123456-X)"
    const letters = countLetters(line);
    const isShort = /^[A-Z&]{2,4}$/.test(line.trim()); // "KK" or "H&M"
    if ((letters < 3 && !isShort) || letters < line.replace(/\s/g, "").length / 2) continue;
    if (NOT_SHOP_RE.test(line)) continue;
    if (MAYBE_SHOP_RE.test(line) && !SHOP_WORD_RE.test(line)) continue;
    return line.replace(/[^\w&'.\- ]/g, "").replace(/\s+/g, " ").trim().slice(0, 100);
  }
  return "";
}

function buildDate(year: string, month: string | number, day: string) {
  const date = `${year.length === 2 ? "20" + year : year}-${pad(month)}-${pad(day)}`;
  return isRealDate(date) ? date : "";
}

// try common date formats, DD/MM before MM/DD for MY
function guessDate(text: string) {
  const dates = [];
  for (const m of text.matchAll(/\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/g)) dates.push(buildDate(m[1], m[2], m[3]));
  for (const m of text.matchAll(/\b(\d{1,2}) ?[-/.] ?(\d{1,2}) ?[-/.] ?(\d{4}|\d{2})\b/g)) dates.push(buildDate(m[3], m[2], m[1]), buildDate(m[3], m[1], m[2]));
  for (const m of text.matchAll(/\b(\d{1,2})[\s-]*([A-Za-z]{3})[a-z]*[\s\-,]*(\d{4})\b/g)) {
    const month = MONTHS.findIndex((name) => name.toLowerCase() === m[2].toLowerCase()) + 1;
    dates.push(buildDate(m[3], month, m[1]));
  }
  return dates.find((date) => date !== "") || ""; // first real date
}

export function buildResult(text: string): OcrResult {
  const { items, total } = parseItems(text);
  const date = guessDate(text);
  const hits = APPS.filter((app) => app.word.test(text)).length + PAY_WORDS.filter((word) => word.test(text)).length;
  const wallet = hits >= 2 && items.length < 2 ? parseEwallet(text) : null;
  if (wallet) return { ...wallet, date };
  return { merchant: guessMerchant(text), date, items, total };
}

// higher is better, used to pick the best ocr pass
export function scoreResult(result: OcrResult) {
  const sum = result.items.reduce((s, x) => s + Number(x.price) * Number(x.quantity), 0);
  const addsUp = result.total > 0 && result.items[0]?.name !== TOTAL_ONLY && Math.abs(sum - result.total) < 0.05;
  return (addsUp ? 4 : 0) + (result.total > 0 ? 2 : 0) + (result.date ? 1 : 0) + (result.merchant ? 1 : 0) + (result.items.length ? 1 : 0);
}