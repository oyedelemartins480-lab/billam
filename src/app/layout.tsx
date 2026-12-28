import type { Metadata, Viewport } from "next";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/geist-mono";
import "./globals.css";
import { env } from "@/lib/env";

export const metadata: Metadata = {
  metadataBase: new URL(env.appUrl),
  title: {
    default: "Billam — Send a proper invoice in 60 seconds",
    template: "%s · Billam",
  },
  description:
    "Invoices for Nigerian businesses. Create a branded invoice in under a minute, send it on WhatsApp or email, and get paid by card or transfer from the same link.",
  openGraph: {
    title: "Billam — Send a proper invoice in 60 seconds",
    description: "Branded invoices, a pay link on every invoice, and automatic reminders. Built for Nigerian businesses.",
    siteName: "Billam",
    locale: "en_NG",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Billam — Send a proper invoice in 60 seconds",
    description: "Branded invoices, a pay link on every invoice, and automatic reminders. Built for Nigerian businesses.",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafafb" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0d12" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-NG">
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
