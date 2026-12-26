# Smart Receipt Ledger

Next.js 15, Tailwind CSS, Prisma + Neon Postgres, Auth.js v5

## Run

```bash
npm install
cp .env.example .env        # fill in the secrets
npx prisma db push          # create tables in Neon
npm run dev
```

## Setup notes

- Google login needs this redirect URI: `http://localhost:3000/api/auth/callback/google`
- The camera only works on HTTPS, so test it on a phone after deploying to Vercel.

## Receipt photos

- The photo is read in the browser with tesseract.js. It is never uploaded or stored.
- `lib/ocr/cleanPhoto.ts` cleans the photo before reading it.
- `lib/ocr/findReceiptDetails.ts` finds the shop name, date, items and total in the text. It also reads e-wallet screenshots.
- `lib/ocr/scanReceipt.ts` runs the two steps above with tesseract.js.
- The first scan downloads about 10 MB of language data.
- Always check the filled in rows before saving.
