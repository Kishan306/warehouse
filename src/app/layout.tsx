import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import { NavBar } from "@/components/nav-bar";
import { ToastProvider } from "@/components/toast";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Warehouse Management",
  description: "Track warehouses, storage spaces and stock.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-gray-50 font-sans text-gray-900">
        <Suspense fallback={<div className="h-14 border-b border-gray-200 bg-white" />}>
          <NavBar />
        </Suspense>
        <ToastProvider>
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
        </ToastProvider>
      </body>
    </html>
  );
}
