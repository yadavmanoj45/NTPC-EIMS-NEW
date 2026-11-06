import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "NML ELECTRIC IMS - Electrical Inventory Management System",
  description: "Enterprise-grade Electrical Inventory Management System for industrial and PSU environments.",
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/favicon.png", type: "image/png" },
      { url: "/cbcmp-logo.png", type: "image/png" },
    ],
    shortcut: ["/cbcmp-logo.png"],
    apple: ["/cbcmp-logo.png"],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-100 font-sans text-slate-800 antialiased">
        {children}
      </body>
    </html>
  );
}
