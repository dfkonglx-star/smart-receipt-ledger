import { prisma, getUserId, error, NEED_LOGIN, NOT_FOUND } from "@/lib/shared/server";

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const userId = await getUserId();
  if (!userId) return error(NEED_LOGIN, 401);

  const { count } = await prisma.recurring.deleteMany({ where: { id, userId } });
  if (count === 0) return error(NOT_FOUND, 404);
  return Response.json({ ok: true });
}
