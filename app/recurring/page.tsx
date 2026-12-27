import { prisma, requireUser } from "@/lib/shared/server";
import RecurringManager from "@/components/recurring/RecurringManager";
import PageHeader from "@/components/shared/PageHeader";

export default async function RecurringPage() {
  const { userId } = await requireUser();
  const rules = await prisma.recurring.findMany({ where: { userId }, orderBy: { name: "asc" } });

  return (
    <main className="page">
      <PageHeader title="🔁 Recurring expenses" />
      <RecurringManager rows={rules} />
    </main>
  );
}
