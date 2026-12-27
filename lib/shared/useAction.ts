"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";

// run async action, show toast, refresh page
export function useAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function run(fn: () => Promise<unknown>, okMsg: string) {
    setBusy(true);
    try {
      await fn();
      toast.success(okMsg);
      router.refresh();
      return true;
    } catch (e: any) {
      toast.error(e.message || "Something went wrong");
      return false;
    } finally { setBusy(false); }
  }

  return { busy, run };
}