"use client";

import { useState } from "react";
import { CURRENCY_NAMES, convert, type Rates } from "@/lib/currency/exchangeRates";
import { formatNumber } from "@/lib/shared/utils";

export default function CurrencyConverter({ rates }: { rates: Rates }) {
  const [amount, setAmount] = useState("100");
  const [from, setFrom] = useState("USD");
  const [to, setTo] = useState("MYR");

  function swap() {
    setFrom(to);
    setTo(from);
  }

  return (
    <>
      <section className="space-y-3">
        <label>Amount<input type="number" inputMode="decimal" min="0" step="any" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
        <label>From<CurrencySelect value={from} onChange={setFrom} /></label>
        <label>To<CurrencySelect value={to} onChange={setTo} /></label>
        <button onClick={swap} className="dashed">⇄ Swap</button>
      </section>

      <section>
        <p className="total break-all">{formatNumber(convert(rates, Number(amount), from, to))} {to}</p>
        <p className="muted">1 {from} = {formatNumber(convert(rates, 1, from, to))} {to}</p>
        <p className="muted">{rates.live ? `Live rates, updated ${rates.updated} UTC` : "Offline rates, may differ from live"}</p>
      </section>
    </>
  );
}

// dropdown with every currency
function CurrencySelect({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      {Object.entries(CURRENCY_NAMES).map(([c, name]) => (
        <option key={c} value={c}>{c} · {name}</option>
      ))}
    </select>
  );
}
