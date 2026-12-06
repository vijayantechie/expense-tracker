import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: { default: "Expense Tracker", template: "%s · Expense Tracker" },
  description: "Track spending, set budgets and see how much you save.",
  applicationName: "Expense Tracker",
  // iPhone / iPad: open full screen from the home screen icon
  appleWebApp: { capable: true, title: "Expenses", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#650086",
  viewportFit: "cover", // lets the bottom bar sit above the iPhone home indicator
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
