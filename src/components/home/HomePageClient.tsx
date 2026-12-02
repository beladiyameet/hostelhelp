"use client";

import { useMemo, useState } from "react";
import { CategoriesSection } from "@/components/home/CategoriesSection";
import { FeaturedPropertiesSection } from "@/components/home/FeaturedPropertiesSection";
import { HeroSection } from "@/components/home/HeroSection";
import { HowItWorksSection } from "@/components/home/HowItWorksSection";
import { OwnerCtaSection } from "@/components/home/OwnerCtaSection";
import { PopularCitiesSection } from "@/components/home/PopularCitiesSection";
import { WhyChooseSection } from "@/components/home/WhyChooseSection";
import { Footer } from "@/components/layout/Footer";
import { Navbar, type NavActionType } from "@/components/layout/Navbar";
import {
  PhaseNoticeDialog,
  type PhaseNoticeContent,
} from "@/components/ui/phase-notice-dialog";
import { DEMO_PROPERTIES } from "@/data/properties";
import { formatInr } from "@/lib/utils";
import type {
  CitySlug,
  DemoProperty,
  PropertyCategory,
} from "@/types/accommodation";

const ACTION_NOTICES: Record<
  NavActionType | "terms" | "privacy" | "contact",
  PhaseNoticeContent
> = {
  login: {
    badge: "Upcoming Phase",
    title: "Account sign-in opens in a later phase",
    description:
      "The current build focuses on the HostelHelp homepage and visual discovery experience. Authentication is not active yet.",
    highlights: [
      "Seeker accounts for saving favourites and sending inquiries.",
      "Owner accounts for publishing and managing listings.",
      "Admin moderation tools powered by Supabase Auth & PostgreSQL RLS.",
    ],
  },
  register: {
    badge: "Upcoming Phase",
    title: "Registration opens in a later phase",
    description:
      "Separate onboarding flows for Seekers and Property Owners are planned for our authentication phase.",
    highlights: [
      "No fake signup forms or placeholder passwords.",
      "Built on Supabase Auth with strict role separation.",
      "Initial launch focus starts with Surat, Gujarat.",
    ],
  },
  "list-property": {
    badge: "Owner Portal · Upcoming",
    title: "List Your Property on HostelHelp",
    description:
      "The property submission workflow and image uploader are scheduled for the Owner Portal phase.",
    highlights: [
      "Add hostels, PGs, private rooms, or shared accommodations.",
      "Upload room photos and structured rent/deposit details.",
      "Receive direct seeker inquiries once listings are approved.",
    ],
  },
  contact: {
    badge: "Contact Placeholder",
    title: "HostelHelp Support",
    description:
      "Dedicated student and property-owner support channels will be published alongside our Surat beta launch.",
    highlights: [
      "Launch region: Surat, Gujarat, India.",
      "Expansion roadmap: Ahmedabad, Vadodara, Rajkot, Gandhinagar & Anand.",
    ],
  },
  terms: {
    badge: "Legal Placeholder",
    title: "Terms of Service",
    description:
      "Final Terms of Service for seekers and property owners will be published prior to live user registration.",
    highlights: [
      "Clear listing guidelines and transparent rent disclosures.",
      "Moderation and reporting policies for suspicious listings.",
    ],
  },
  privacy: {
    badge: "Legal Placeholder",
    title: "Privacy Policy",
    description:
      "HostelHelp's Privacy Policy will be published before collecting user accounts, inquiries, or verification documents.",
    highlights: [
      "Current homepage collects zero personal data or tracking cookies.",
      "Future phases protect user data with PostgreSQL Row Level Security.",
    ],
  },
};

function scrollToSection(id: string) {
  const element = document.getElementById(id);
  if (element) {
    element.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

/**
 * Coordinates the 9-section HostelHelp homepage, interactive demo filtering, and preview dialogs.
 */
export function HomePageClient() {
  const [selectedCity, setSelectedCity] = useState<CitySlug | "all">("all");
  const [selectedCategory, setSelectedCategory] = useState<
    PropertyCategory | "all"
  >("all");
  const [activeNotice, setActiveNotice] = useState<PhaseNoticeContent | null>(
    null
  );

  const filteredProperties = useMemo(() => {
    return DEMO_PROPERTIES.filter((property) => {
      const cityMatches =
        selectedCity === "all" || property.citySlug === selectedCity;
      const categoryMatches =
        selectedCategory === "all" || property.category === selectedCategory;
      return cityMatches && categoryMatches;
    });
  }, [selectedCity, selectedCategory]);

  const handleCategoryCardClick = (category: PropertyCategory) => {
    setSelectedCategory((prev) => (prev === category ? "all" : category));
    scrollToSection("featured-properties");
  };

  const handleCityCardClick = (city: CitySlug) => {
    setSelectedCity((prev) => (prev === city ? "all" : city));
    scrollToSection("featured-properties");
  };

  const handleResetFilters = () => {
    setSelectedCity("all");
    setSelectedCategory("all");
  };

  const handleInspectDemoProperty = (property: DemoProperty) => {
    setActiveNotice({
      badge: "Sample Demo Listing",
      title: property.title,
      description: `${property.categoryLabel} in ${property.locality}, ${property.cityName}. Displayed using local demo data for homepage preview.`,
      highlights: [
        `Sample monthly rent: ${formatInr(property.monthlyRentInr)} · Deposit: ${formatInr(property.securityDepositInr)}`,
        `Room setup: ${property.roomType} (${property.genderPreference})`,
        `Nearby landmark: ${property.nearbyLandmark}`,
        "Direct owner inquiries & real-time availability launch in upcoming phases.",
      ],
    });
  };

  return (
    <div className="flex min-h-screen flex-col">
      {/* 1. Navigation */}
      <Navbar
        onActionSelect={(action) => setActiveNotice(ACTION_NOTICES[action])}
      />

      <main id="main-content" className="flex-1">
        {/* 2. Hero and search */}
        <HeroSection
          selectedCity={selectedCity}
          selectedCategory={selectedCategory}
          onCityChange={setSelectedCity}
          onCategoryChange={setSelectedCategory}
          onSearchSubmit={() => scrollToSection("featured-properties")}
        />

        {/* 3. Accommodation categories */}
        <CategoriesSection
          selectedCategory={selectedCategory}
          onSelectCategory={handleCategoryCardClick}
        />

        {/* 4. Featured properties */}
        <FeaturedPropertiesSection
          properties={filteredProperties}
          selectedCity={selectedCity}
          selectedCategory={selectedCategory}
          onCityChange={setSelectedCity}
          onCategoryChange={setSelectedCategory}
          onResetFilters={handleResetFilters}
          onInspectDemo={handleInspectDemoProperty}
        />

        {/* 5. Popular cities */}
        <PopularCitiesSection
          selectedCity={selectedCity}
          onSelectCity={handleCityCardClick}
        />

        {/* 6. Facilities and benefits */}
        <WhyChooseSection />

        {/* 7. How HostelHelp works */}
        <HowItWorksSection />

        {/* 8. Property owner section */}
        <OwnerCtaSection
          onListPropertyClick={() =>
            setActiveNotice(ACTION_NOTICES["list-property"])
          }
        />
      </main>

      {/* 9. Footer */}
      <Footer
        onActionSelect={(action) => setActiveNotice(ACTION_NOTICES[action])}
      />

      <PhaseNoticeDialog
        notice={activeNotice}
        onClose={() => setActiveNotice(null)}
      />
    </div>
  );
}
