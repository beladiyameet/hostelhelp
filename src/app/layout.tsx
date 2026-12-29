import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const plusJakarta = localFont({
  src: './fonts/PlusJakartaSans.ttf',
  weight: '200 800',
  variable: "--font-plus-jakarta",
  display: "swap",
});

const jetbrainsMono = localFont({
  src: './fonts/JetBrainsMono.ttf',
  weight: '100 800',
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "HostelHelp · Find Your Stay",
    template: "%s · HostelHelp",
  },
  description:
    "Discover comfortable and affordable hostels, PGs, private rooms, and shared rentals near your college or workplace in Surat and across Gujarat.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${plusJakarta.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        {children}
        <DeviceCleanup />
        <Suspense fallback={null}><Feedback /></Suspense>
      </body>
    </html>
  );
}

import { Suspense } from "react";
import { DeviceCleanup } from "@/components/discovery/DiscoveryTools";
import { Feedback } from "@/components/ui/Feedback";
