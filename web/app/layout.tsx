import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Providers from "@/components/Providers";
import { ToasterProvider } from "@/components/Toaster";
import Nav from "@/components/Nav";
import NotificationBridge from "@/components/NotificationBridge";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Jobs Platform",
  description: "Register, log in, browse jobs, and apply.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body
        className="min-h-full flex flex-col bg-zinc-50 dark:bg-black text-zinc-900 dark:text-zinc-50"
        suppressHydrationWarning
      >
        <Providers>
          <ToasterProvider>
            <Nav />
            <NotificationBridge />
            <main className="mx-auto w-full max-w-5xl px-4 py-8 flex-1">{children}</main>
          </ToasterProvider>
        </Providers>
      </body>
    </html>
  );
}
