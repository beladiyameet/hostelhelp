"use client";

import { Navbar } from "@/components/layout/Navbar";

interface DiscoveryNavbarProps {
  desktopAuthSlot: React.ReactNode;
  mobileAuthSlot: React.ReactNode;
  activeRoute?: "search" | "detail";
}

/**
 * Sticky top navigation shared by public Search & Property Detail routes,
 * delegating cleanly to the unified HostelHelp public Navbar.
 */
export function DiscoveryNavbar({
  desktopAuthSlot,
  mobileAuthSlot,
  activeRoute = "search",
}: DiscoveryNavbarProps) {
  return (
    <Navbar
      desktopAuthSlot={desktopAuthSlot}
      mobileAuthSlot={mobileAuthSlot}
      activeRoute={activeRoute}
    />
  );
}
