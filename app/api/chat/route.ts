import { getUserId, error, NEED_LOGIN } from "@/lib/shared/server";
import { handleMessage } from "@/lib/chatbot/chooseReply";

export async function POST(req: Request) {
  const userId = await getUserId();
  if (!userId) return error(NEED_LOGIN, 401);

  const body = await req.json().catch(() => null);
  if (typeof body?.message !== "string") return error("Invalid request");

  try {
    return Response.json(await handleMessage(userId, body.message));
  } catch (e) {
    console.log("chat error", e);
    return error("Something went wrong, please try again.", 500);
  }
}
