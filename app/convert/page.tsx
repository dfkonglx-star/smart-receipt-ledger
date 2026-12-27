import { requireUser } from "@/lib/shared/server";
import { getRates } from "@/lib/currency/exchangeRates";
import CurrencyConverter from "@/components/currency/CurrencyConverter";
import PageHeader from "@/components/shared/PageHeader";

export default async function ConvertPage() {
  await requireUser();
  const rates = await getRates();

  return (
    <main className="page">
      <PageHeader title="💱 Currency converter" />
      <CurrencyConverter rates={rates} />
      <p className="muted">You can also ask the assistant: &quot;100 USD to MYR&quot;.</p>
    </main>
  );
}
