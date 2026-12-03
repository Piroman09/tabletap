import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Bricolage_Grotesque } from "next/font/google";
import { ThemeColor } from "@/components/theme/theme-color";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { APP_URL } from "@/lib/env";
import "./globals.css";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});

const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

const displayFont = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: {
    default: "TableTap — QR menus and table ordering for cafes",
    template: "%s · TableTap",
  },
  description:
    "Customers scan the QR on the table, order from their phone and pay at the counter. Cafes get a live kitchen screen, menu management and QR codes for every table.",
  openGraph: {
    title: "TableTap — QR menus and table ordering for cafes",
    description:
      "QR menus, live orders and table management for small cafes. No app, no commission.",
    type: "website",
    url: APP_URL,
  },
  twitter: {
    card: "summary_large_image",
    title: "TableTap — QR menus and table ordering for cafes",
    description:
      "QR menus, live orders and table management for small cafes. No app, no commission.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1a5b3f",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${displayFont.variable} font-sans antialiased`}
      >
        <ThemeProvider>
          {children}
          <Toaster />
          <ThemeColor />
        </ThemeProvider>
      </body>
    </html>
  );
}
