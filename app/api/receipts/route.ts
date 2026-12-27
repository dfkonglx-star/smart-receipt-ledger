import { prisma, getUserId, error, NEED_LOGIN } from "@/lib/shared/server";
import { readReceipt } from "@/lib/shared/formValidation";

export async function POST(req: Request) {
  const userId = await getUserId();
  if (!userId) return error(NEED_LOGIN, 401);

  const result = readReceipt(await req.json().catch(() => null));
  if (result.error) return error(result.error);

  const receipt = await prisma.receipt.create({ data: { ...result.receipt, userId, items: { create: result.items } } });
  return Response.json({ id: receipt.id });
}
