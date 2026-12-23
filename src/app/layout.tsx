import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { HACKATHON_META } from "@/config/cloudwise";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "CloudWise — Cloud Service Model & Cost Advisor | ABES Hackathon 2026",
  description:
    "Recommend IaaS/PaaS/SaaS and deployment models, compare monthly costs on the ABES Cloud rate card, and simulate 24-hour elastic scaling.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen font-sans flex flex-col bg-[#f4f7fb] text-slate-900">
        <Navbar />
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {children}
        </main>
        <footer className="border-t border-slate-200 bg-white mt-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-slate-500">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-semibold text-slate-700">CloudWise</span>
              <span>Problem {HACKATHON_META.problemNumber} · Cloud Hackathon 2026</span>
              <span className="font-mono text-slate-600">Roll: {HACKATHON_META.rollNo}</span>
            </div>
            <div>
              All prices are simulated using the fictional ABES Cloud rate card · Zero-cost free-tier deployment
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
