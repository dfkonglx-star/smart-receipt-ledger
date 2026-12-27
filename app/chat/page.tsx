import { requireUser } from "@/lib/shared/server";
import { ensureRecurring } from "@/lib/recurring/recordDueExpenses";
import ChatWindow from "@/components/chatbot/ChatWindow";
import PageHeader from "@/components/shared/PageHeader";

export default async function ChatPage() {
  const { userId } = await requireUser();
  await ensureRecurring(userId); // record recurring expenses that are due
  return (
    <main className="page">
      <PageHeader title="🤖 Expense assistant" />
      <ChatWindow />
    </main>
  );
}
