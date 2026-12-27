import { prisma, getUserId, error, NEED_LOGIN } from "@/lib/shared/server";
import { ensureRecurring } from "@/lib/recurring/recordDueExpenses";
import { readRecurring } from "@/lib/shared/formValidation";

export async function POST(req: Request) {
  const userId = await getUserId();
  if (!userId) return error(NEED_LOGIN, 401);

  const result = readRecurring(await req.json().catch(() => null));
  if (result.error) return error(result.error);

  await prisma.recurring.create({ data: { userId, ...result.rule! } });
  await ensureRecurring(userId); // record now if the day has passed
  return Response.json({ ok: true });
}
