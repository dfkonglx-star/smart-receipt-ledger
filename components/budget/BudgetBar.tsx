// progress bar color: green < 80%, yellow >= 80%, red if over
function budgetColor(spent: number, budget: number) {
  if (spent > budget) return "bg-rose-500";
  if (spent >= budget * 0.8) return "bg-amber-400";
  return "bg-emerald-500";
}

export default function BudgetBar({ spent, budget }: { spent: number; budget: number }) {
  return (
    <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
      <div className={"h-full rounded-full " + budgetColor(spent, budget)} style={{ width: Math.min(100, (spent / budget) * 100) + "%" }} />
    </div>
  );
}
