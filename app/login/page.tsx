import { redirect } from "next/navigation";
import { auth, signIn } from "@/lib/shared/server";

const FEATURES = [
  ["📷", "Receipts", "scan"],
  ["🤖", "Assistant", "chat"],
  ["🎯", "Budget", "plan"],
  ["📊", "Ledger", "track"],
];

export default async function LoginPage() {
  const session = await auth();
  if (session?.user) redirect("/");

  async function login() {
    "use server";
    await signIn("google", { redirectTo: "/" });
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-slate-200 p-6">
      {/* looks like a paper receipt */}
      <div className="w-full max-w-sm drop-shadow-xl">
        <div className="space-y-6 rounded-t-2xl bg-white px-8 pb-6 pt-10">
          <header className="text-center">
            <p className="text-5xl">🧾</p>
            <h1 className="mt-4 text-3xl">Xiao Cai Ji</h1>
            <p className="mt-1 text-sm text-slate-500">The Smart Receipt Ledger</p>
          </header>

          <ul className="space-y-3 border-y-2 border-dashed border-slate-200 py-5 font-mono text-sm">
            {FEATURES.map(([icon, name, detail]) => (
              <li key={name} className="row">
                <span>{icon} {name}</span>
                <span className="text-slate-500">{detail}</span>
              </li>
            ))}
          </ul>

          <form action={login}>
            <button className="btn w-full">Sign in with Google</button>
          </form>
          <p className="text-center text-xs text-slate-500">Receipt photos never leave your device</p>
        </div>
        <div className="torn-edge" />
      </div>
    </main>
  );
}
