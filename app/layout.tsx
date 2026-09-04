import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "InterviewAce — Practice interviews with an AI coach",
  description:
    "Realistic behavioral, technical, and company-fit interview practice. Get structured feedback on every answer.",
  openGraph: {
    title: "InterviewAce — Practice interviews with an AI coach",
    description:
      "Realistic behavioral, technical, and company-fit interview practice. Get structured feedback on every answer.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen bg-background text-ink">{children}</body>
    </html>
  );
}