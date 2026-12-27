import type { Metadata, Viewport } from "next";
import { Toaster } from "react-hot-toast";
import "./globals.css";

export const metadata: Metadata = { title: "Xiao Cai Ji: The Smart Receipt Ledger", description: "Track receipts, budgets and spending" };
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#1f2937", interactiveWidget: "resizes-content" }; // chat stays visible when phone keyboard opens

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Toaster position="top-center" />
      </body>
    </html>
  );
}
