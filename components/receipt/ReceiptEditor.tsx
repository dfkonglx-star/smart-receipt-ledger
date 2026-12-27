"use client";

import { useRef, useState } from "react";
import { CATEGORIES, api, today, guessCategory } from "@/lib/shared/utils";
import { useAction } from "@/lib/shared/useAction";
import { readReceiptPhoto } from "@/lib/ocr/scanReceipt";

type Item = { name: string; price: number; quantity: number; category: string };
type Receipt = { id: string; merchant: string; date: string; items: Item[] };
type Row = { name: string; price: string; quantity: string; category: string };

const BLANK_ROW: Row = { name: "", price: "", quantity: "1", category: "Food" };

function sumRows(rows: { price: string; quantity: string }[]) {
  return rows.reduce((acc, row) => acc + Number(row.price) * Number(row.quantity), 0);
}

type Props = {
  receipt?: Receipt; // if passed, we're editing; otherwise adding new
  className: string;
  children: React.ReactNode;
};

// modal button to add or edit a receipt
export default function ReceiptEditor({ receipt, className, children }: Props) {
  const { busy, run } = useAction();
  const [open, setOpen] = useState(false);
  const [merchant, setMerchant] = useState("");
  const [date, setDate] = useState("");
  const [rows, setRows] = useState([BLANK_ROW]);
  const [photoUrl, setPhotoUrl] = useState("");
  const [ocrMessage, setOcrMessage] = useState("");
  const scanId = useRef(0); // ignore stale ocr results if user picks another photo

  function handleOpen() {
    setMerchant(receipt?.merchant || "");
    setDate(receipt?.date || today());
    const oldRows = receipt?.items.map((item) => ({ ...item, price: String(item.price), quantity: String(item.quantity) }));
    setRows(oldRows || [BLANK_ROW]);
    setOpen(true);
  }

  function handleClose() {
    setPhoto("");
    setOpen(false);
  }

  function setPhoto(url: string) {
    if (photoUrl) URL.revokeObjectURL(photoUrl); // avoid memory leak
    setPhotoUrl(url);
    setOcrMessage("");
    scanId.current++;
  }

  // run ocr on uploaded receipt image and fill form
  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setPhoto(URL.createObjectURL(file));
    const currentScan = scanId.current;

    try {
      const result = await readReceiptPhoto(file, (p) => {
        if (currentScan === scanId.current) setOcrMessage(`Reading receipt… ${Math.round(p * 100)}%`);
      });
      if (currentScan !== scanId.current) return;

      if (result.merchant) setMerchant(result.merchant);
      if (result.date) setDate(result.date);

      if (result.items.length === 0) {
        setOcrMessage("Couldn't find items in the photo — please fill them in by hand");
        return;
      }

      // try item name first, fallback to shop name
      const parsedRows = result.items.map((item) => {
        const category = guessCategory(item.name);
        return { ...item, category: category === "Other" ? guessCategory(result.merchant) : category };
      });
      setRows(parsedRows);

      // warn if sum doesn't match receipt total
      const mismatch = result.total > 0 && Math.abs(sumRows(parsedRows) - result.total) > 0.05;
      setOcrMessage(mismatch ? `Please check: the total on the receipt is ${result.total.toFixed(2)}` : "✓ Filled in — please check it");
    } catch {
      if (currentScan === scanId.current) setOcrMessage("Couldn't read the photo — please fill it in by hand");
    }
  }

  function updateRow(idx: number, key: keyof Row, val: string) {
    setRows(rows.map((row, i) => (i === idx ? { ...row, [key]: val } : row)));
  }

  async function handleSave() {
    const url = receipt ? `/api/receipts/${receipt.id}` : "/api/receipts";
    const method = receipt ? "PUT" : "POST";
    const ok = await run(() => api(url, method, { merchant, date, items: rows }), "Saved");
    if (ok) handleClose();
  }

  const total = sumRows(rows);

  return (
    <>
      <button onClick={handleOpen} className={className}>{children}</button>

      {open && (
        <div className="overlay">
          <div className="sheet">
            <div className="row">
              <h2>{receipt ? "Edit receipt" : "Add receipt"}</h2>
              <button onClick={handleClose} className="text-2xl text-slate-400">×</button>
            </div>

            {!receipt && !photoUrl && (
              <label className="dashed">📷 Scan a receipt photo<input type="file" accept="image/*" className="hidden" onChange={handleFile} /></label>
            )}

            {photoUrl && (
              <div>
                <img src={photoUrl} alt="Receipt" className="max-h-60 w-full object-contain" />
                <button onClick={() => setPhoto("")} className="link">Remove photo</button>
              </div>
            )}

            {ocrMessage && <p className="text-sm">{ocrMessage}</p>}

            <label>Merchant<input value={merchant} onChange={(e) => setMerchant(e.target.value)} placeholder="e.g. 7-Eleven" /></label>
            <label>Date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>

            <h2>Items</h2>
            {rows.map((row, i) => (
              <div key={i} className="grid grid-cols-2 gap-2 rounded-xl bg-white p-3">
                <input placeholder="Item name" value={row.name} onChange={(e) => updateRow(i, "name", e.target.value)} />
                <select value={row.category} onChange={(e) => updateRow(i, "category", e.target.value)}>
                  {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </select>
                <label>Price<input type="number" inputMode="decimal" value={row.price} onChange={(e) => updateRow(i, "price", e.target.value)} /></label>
                <label>Quantity<input type="number" inputMode="numeric" value={row.quantity} onChange={(e) => updateRow(i, "quantity", e.target.value)} /></label>
                {rows.length > 1 && <button onClick={() => setRows(rows.filter((_, idx) => idx !== i))} className="link text-left">Remove</button>}
              </div>
            ))}
            <button onClick={() => setRows([...rows, BLANK_ROW])} className="dashed">+ Add item</button>

            <p className="row">Total <b>RM {total.toFixed(2)}</b></p>
            <button onClick={handleSave} disabled={busy} className="btn">{busy ? "Saving…" : "Save"}</button>
          </div>
        </div>
      )}
    </>
  );
}
