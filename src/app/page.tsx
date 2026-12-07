import { Suspense } from "react";
import { HomePageClient } from "@/components/home/HomePageClient";
import { HowItWorksSection } from "@/components/home/HowItWorksSection";
import { OwnerCtaSection } from "@/components/home/OwnerCtaSection";
import { WhyChooseSection } from "@/components/home/WhyChooseSection";
import { GuestAuthActions } from "@/components/layout/GuestAuthActions";
import { NavbarAuth } from "@/components/layout/NavbarAuth";

export default function HomePage() {
  return (
    <HomePageClient
      desktopAuthSlot={
        <Suspense fallback={<GuestAuthActions layout="desktop" />}>
          <NavbarAuth layout="desktop" />
        </Suspense>
      }
      mobileAuthSlot={
        <Suspense fallback={<GuestAuthActions layout="mobile" />}>
          <NavbarAuth layout="mobile" />
        </Suspense>
      }
      staticMiddleSlot={
        <>
          <WhyChooseSection />
          <HowItWorksSection />
          <OwnerCtaSection />
        </>
      }
    />
  );
}
