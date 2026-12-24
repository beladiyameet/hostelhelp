import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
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
