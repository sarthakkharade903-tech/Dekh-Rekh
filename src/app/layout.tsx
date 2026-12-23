import type { Metadata, Viewport } from "next";
import {
  JetBrains_Mono,
  Noto_Sans_Devanagari,
  Plus_Jakarta_Sans,
} from "next/font/google";
import { Emergency1930Corner } from "@/components/Emergency1930Corner";
import { HelplineDrawer } from "@/components/HelplineDrawer";
import { ThreatInspectionDrawer } from "@/components/ThreatInspectionDrawer";
import { TopNav } from "@/components/TopNav";
import { UnityVaultProvider } from "@/components/UnityVaultProvider";
import { getMetadataBaseUrl } from "@/lib/appUrl";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const notoDevanagari = Noto_Sans_Devanagari({
  variable: "--font-devanagari",
  subsets: ["devanagari"],
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "600"],
});

export const viewport: Viewport = {
  themeColor: "#1E1B4B",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: getMetadataBaseUrl(),
  title: "Dekh-Rekh — Family & Personal AI Scam Protection",
  description:
    "Protect yourself individually or link family members into one shared digital safety shield.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/logo.png", sizes: "256x256", type: "image/png" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/icon-192.png",
  },
  openGraph: {
    title: "Dekh-Rekh — Family & Personal AI Scam Protection",
    description:
      "Protect yourself individually or link family members into one shared digital safety shield.",
    images: ["/icon-512.png"],
  },
  appleWebApp: {
    capable: true,
    title: "Dekh-Rekh",
    statusBarStyle: "default",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${plusJakarta.variable} ${notoDevanagari.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-canvas text-ink">
        <UnityVaultProvider>
          <TopNav />
          <main className="flex-1">{children}</main>
          <Emergency1930Corner />
          <ThreatInspectionDrawer />
          <HelplineDrawer />
        </UnityVaultProvider>
      </body>
    </html>
  );
}
