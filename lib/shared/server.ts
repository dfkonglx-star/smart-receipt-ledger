// login, db and api errors (server only)
import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { redirect } from "next/navigation";
import { PrismaClient } from "@prisma/client";

export const prisma = new PrismaClient();
export const { handlers, auth, signIn, signOut } = NextAuth({ providers: [Google], pages: { signIn: "/login" } });

// userId is the Google email
export async function requireUser() {
  const user = (await auth())?.user;
  if (!user?.email) redirect("/login");
  return { userId: user.email, user };
}

export const getUserId = async () => (await auth())?.user?.email || undefined;
export const error = (msg: string, status = 400) => Response.json({ error: msg }, { status });
export const NEED_LOGIN = "Please sign in first";
export const NOT_FOUND = "Not found";