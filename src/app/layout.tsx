import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NexusBroker — Two-Sided Jobs & Rentals Brokerage",
  description:
    "Connect employers with job joiners and property owners with renters through a unified broker pipeline and commission ledger.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900">
        {children}
      </body>
    </html>
  );
}
