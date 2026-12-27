import { prisma, getUserId, error, NEED_LOGIN, NOT_FOUND } from "@/lib/shared/server";
import { readReceipt } from "@/lib/shared/formValidation";

type Ctx = { params: Promise<{ id: string }> };

// Edit receipt, old items are replaced by new items
export async function PUT(req: Request, { params }: Ctx) {
  const { id } = await params;
  const userId = await getUserId();
  if (!userId) return error(NEED_LOGIN, 401);

  const result = readReceipt(await req.json().catch(() => null));
  if (result.error) return error(result.error);

  if (!(await prisma.receipt.findFirst({ where: { id, userId } }))) return error(NOT_FOUND, 404);
  await prisma.receipt.update({ where: { id }, data: { ...result.receipt, items: { deleteMany: {}, create: result.items } } });
  return Response.json({ ok: true });
}

export async function DELETE(req: Request, { params }: Ctx) {
  const { id } = await params;
  const userId = await getUserId();
  if (!userId) return error(NEED_LOGIN, 401);

  const { count } = await prisma.receipt.deleteMany({ where: { id, userId } });
  if (count === 0) return error(NOT_FOUND, 404);
  return Response.json({ ok: true });
}
