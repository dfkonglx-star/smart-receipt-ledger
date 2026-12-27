import { prisma, getUserId, error, NEED_LOGIN } from "@/lib/shared/server";
import { readBudgets } from "@/lib/shared/formValidation";

// Save budgets
export async function PUT(req: Request) {
  const userId = await getUserId();
  if (!userId) return error(NEED_LOGIN, 401);

  const result = readBudgets(await req.json().catch(() => null));
  if (result.error) return error(result.error);
  const rows = result.budgets!.map((budget) => ({ userId, ...budget }));

  // Delete old budgets and save new ones together, if one fails nothing changes
  await prisma.$transaction([prisma.budget.deleteMany({ where: { userId } }), prisma.budget.createMany({ data: rows })]);
  return Response.json({ ok: true });
}
